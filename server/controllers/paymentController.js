const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const gateway = require("../payments");
const notify = require("../mail/notify");

// bookingController also loads this file, so read it lazily to avoid a require loop
const ticketToken = (id) => require("./bookingController").ticketToken(id);

const isId = (id) => mongoose.Types.ObjectId.isValid(id);
const toPaise = (rupees) => Math.round(rupees * 100);

function readAttendee(body) {
  const name = String(body.name || "").trim().slice(0, 100);
  const email = String(body.email || "").trim().slice(0, 200);
  const phone = String(body.phone || "").trim().slice(0, 30);
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return null;
  return { name, email, phone };
}

// ATOMIC: turn a still-valid hold into a confirmed booking (only one request can win)
const confirmHold = (bookingId, userId, payment) =>
  Booking.findOneAndUpdate(
    { _id: bookingId, user: userId, status: "held", expiresAt: { $gt: new Date() } },
    { status: "confirmed", confirmedAt: new Date(), payment, $unset: { expiresAt: 1 } },
    { returnDocument: "after" }
  );

// Tells the client why a hold can't be paid for any more
async function holdProblem(res, bookingId, userId) {
  const b = await Booking.findOne({ _id: bookingId, user: userId }).select("status");
  if (!b) return res.status(404).json({ msg: "Booking not found" });
  if (b.status === "confirmed") return res.status(409).json({ msg: "This booking is already paid and confirmed" });
  return res.status(410).json({ msg: "Your 10 minutes ran out, so the seats were released. Please pick them again." });
}

// Give money back for a payment (used for cancellations and late payments)
exports.refundPayment = async (payment) => {
  try {
    const { refundId } = await gateway.refund({ paymentId: payment.paymentId, amount: payment.amount });
    await Payment.updateOne({ _id: payment._id }, { status: "refunded", refundId, refundedAt: new Date() });
    return { ok: true, refundId, amount: payment.amount / 100 };
  } catch (err) {
    console.error("Refund failed for", payment.orderId, err.message);
    await Payment.updateOne({ _id: payment._id }, { status: "refund_failed", failureReason: err.message });
    return { ok: false, amount: payment.amount / 100 };
  }
};

// ---------------------------------------------------------------------------
// POST /api/bookings/:id/pay   body: { name, email, phone }
// Saves the attendee and opens a payment order. Free events are confirmed here.
exports.startPayment = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ msg: "Booking not found" });
    const attendee = readAttendee(req.body);
    if (!attendee) return res.status(400).json({ msg: "Please enter the attendee's name and a valid email" });

    const booking = await Booking.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id, status: "held", expiresAt: { $gt: new Date() } },
      { attendee },
      { returnDocument: "after" }
    );
    if (!booking) return holdProblem(res, req.params.id, req.user.id);

    // The organizer cancelled the event while this person was checking out
    const { eventCancelled, expireHold } = require("./bookingController");
    if (await eventCancelled(booking._id)) {
      await expireHold({ _id: booking._id });
      return res.status(410).json({ msg: "This event was cancelled by the organizer" });
    }

    // Free tickets: nothing to pay
    if (booking.total <= 0) {
      const done = await confirmHold(booking._id, req.user.id, { status: "free" });
      if (!done) return holdProblem(res, booking._id, req.user.id);
      notify.bookingConfirmed(done._id, ticketToken(done._id));
      return res.json({ free: true, bookingId: done._id });
    }

    // Reuse the open order for this booking (e.g. after a failed try), or make one
    const amount = toPaise(booking.total);
    let payment = await Payment.findOne({ booking: booking._id, status: { $in: ["created", "failed"] }, amount })
      .sort({ createdAt: -1 });
    if (!payment) {
      const { orderId } = await gateway.createOrder({ amount, receipt: String(booking._id) });
      payment = await Payment.create({
        booking: booking._id, user: req.user.id, provider: gateway.name, amount, orderId,
      });
    }

    res.json({
      provider: gateway.name,
      orderId: payment.orderId,
      amount: payment.amount,
      currency: payment.currency,
      expiresAt: booking.expiresAt,
      prefill: attendee,
    });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// POST /api/bookings/:id/pay/verify   body: { orderId, paymentId, signature }
// The gateway says it's paid; we check its signature, then confirm the booking.
exports.verifyPayment = async (req, res) => {
  try {
    const { orderId, paymentId, signature } = req.body;
    if (!isId(req.params.id) || typeof orderId !== "string" || typeof paymentId !== "string") {
      return res.status(400).json({ msg: "Missing payment details" });
    }

    const payment = await Payment.findOne({ orderId, booking: req.params.id, user: req.user.id });
    if (!payment) return res.status(404).json({ msg: "Payment not found" });

    // Same payment reported twice (e.g. double click): just say it's done
    if (payment.status === "paid" && payment.paymentId === paymentId) {
      return res.json({ confirmed: true, bookingId: payment.booking });
    }
    if (!gateway.verifySignature({ orderId, paymentId, signature })) {
      return res.status(400).json({ msg: "We couldn't verify this payment" });
    }

    // ATOMIC: an order can only be marked paid once
    const paid = await Payment.findOneAndUpdate(
      { _id: payment._id, status: { $in: ["created", "failed"] } },
      { status: "paid", paymentId, paidAt: new Date(), $unset: { failureReason: 1 } },
      { returnDocument: "after" }
    );
    if (!paid) return res.status(409).json({ msg: "This order was already paid" });

    const confirmed = await confirmHold(req.params.id, req.user.id, {
      status: "paid", provider: paid.provider, paymentId, method: paid.method, paidAt: paid.paidAt,
    });

    if (!confirmed) {
      // Money arrived but the hold had already run out (or the event was cancelled): give it straight back
      const refund = await exports.refundPayment(paid);
      const { eventCancelled } = require("./bookingController");
      if (await eventCancelled(req.params.id)) {
        return res.status(410).json({
          msg: refund.ok
            ? `The organizer cancelled this event while you were paying. We've refunded ₹${refund.amount}.`
            : "The organizer cancelled this event while you were paying. We'll refund you; please contact support if you don't see it.",
          refunded: refund.ok,
        });
      }
      return res.status(410).json({
        msg: refund.ok
          ? `Your 10 minutes ran out before the payment finished, so the seats were released. We've refunded ₹${refund.amount}.`
          : "Your 10 minutes ran out before the payment finished. We'll refund you; please contact support if you don't see it.",
        refunded: refund.ok,
      });
    }

    notify.bookingConfirmed(confirmed._id, ticketToken(confirmed._id));
    res.json({ confirmed: true, bookingId: confirmed._id });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// POST /api/bookings/:id/pay/failed   body: { orderId, reason }
// The payment didn't go through. The seats stay held so the person can try again.
exports.paymentFailed = async (req, res) => {
  try {
    const reason = String(req.body.reason || "Payment failed").slice(0, 200);
    await Payment.updateOne(
      { orderId: String(req.body.orderId || ""), booking: req.params.id, user: req.user.id, status: "created" },
      { status: "failed", failureReason: reason }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// POST /api/payments/mock/:orderId   body: { outcome: "success" | "fail", method }
// Only for the demo gateway: plays the part of the bank/gateway.
exports.mockGateway = async (req, res) => {
  try {
    if (gateway.name !== "mock") return res.status(404).json({ msg: "Demo payments are switched off" });
    const payment = await Payment.findOne({ orderId: req.params.orderId, user: req.user.id });
    if (!payment) return res.status(404).json({ msg: "Order not found" });
    if (!["created", "failed"].includes(payment.status)) {
      return res.status(409).json({ msg: "This order is already closed" });
    }

    const method = ["upi", "card", "netbanking"].includes(req.body.method) ? req.body.method : "upi";
    await Payment.updateOne({ _id: payment._id }, { method });

    // A short pause so it feels like a real gateway
    await new Promise((r) => setTimeout(r, 600));
    const result = gateway.simulatePayment({ orderId: payment.orderId, outcome: req.body.outcome });
    if (!result.ok) return res.status(402).json({ msg: result.reason });
    res.json({ orderId: payment.orderId, paymentId: result.paymentId, signature: result.signature });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

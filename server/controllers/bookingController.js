const crypto = require("crypto");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Event = require("../models/Event");
const Seat = require("../models/Seat");
const Payment = require("../models/Payment");
const { refundPayment } = require("./paymentController");
const notify = require("../mail/notify");

const MAX_PER_BOOKING = 10;
const HOLD_MINUTES = 10;
const isId = (id) => mongoose.Types.ObjectId.isValid(id);

// ---------------------------------------------------------------------------
// Ticket QR codes: "TKT-<bookingId>-<signature>". The signature is made with
// the server secret, so nobody can make up a valid ticket by guessing an id.
// The prefix is deliberately not the site's brand name, so renaming the site
// never breaks tickets people already have. "AISLE-" is still accepted for
// tickets issued before the rename.
const sign = (id) =>
  crypto.createHmac("sha256", process.env.JWT_SECRET).update(`ticket:${id}`).digest("base64url").slice(0, 20);
const ticketToken = (id) => `TKT-${id}-${sign(id)}`;
function readToken(token) {
  const m = /^(?:TKT|AISLE)-([a-f0-9]{24})-([A-Za-z0-9_-]{20})$/.exec(String(token || "").trim());
  if (!m) return null;
  const expected = Buffer.from(sign(m[1]));
  const given = Buffer.from(m[2]);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given) ? m[1] : null;
}

// Give a booking's seats/tickets back to the event
async function freeBooking(booking) {
  if (booking.seats?.length) {
    await Seat.updateMany(
      { _id: { $in: booking.seats }, bookedBy: booking.user },
      { status: "available", bookedBy: null }
    );
  } else {
    await Event.updateOne({ _id: booking.event._id || booking.event }, { $inc: { ticketsSold: -booking.quantity } });
  }
}

// Turn a hold into "expired" and free its seats. The status check in the
// query makes this safe if confirm and expire happen at the same moment:
// only one of them can flip the booking.
async function expireHold(filter) {
  const b = await Booking.findOneAndUpdate({ ...filter, status: "held" }, { status: "expired" }, { returnDocument: "after" });
  if (b) await freeBooking(b);
  return b;
}

// Cancel one confirmed booking: flip its status, put its seats/tickets back,
// and refund it if it was paid online. Used when a buyer cancels and when the
// organizer cancels the whole event. Returns null if it wasn't confirmed.
async function cancelConfirmed(booking, { by, reason = "", filter = {} }) {
  // ATOMIC: only one request can flip confirmed -> cancelled
  const cancelled = await Booking.findOneAndUpdate(
    { _id: booking._id, status: "confirmed", ...filter },
    { status: "cancelled", cancelledAt: new Date(), cancelledBy: by, ...(reason ? { cancelReason: reason } : {}) },
    { returnDocument: "after" }
  );
  if (!cancelled) return null;

  await freeBooking(cancelled);

  let refund = null;
  const payment = await Payment.findOne({ booking: booking._id, status: "paid" });
  if (payment) {
    refund = await refundPayment(payment);
    await Booking.updateOne(
      { _id: booking._id },
      refund.ok
        ? { "payment.status": "refunded", "payment.refundId": refund.refundId, "payment.refundedAt": new Date() }
        : { "payment.status": "refund_failed" }
    );
  }
  return { booking: cancelled, refund };
}
exports.cancelConfirmed = cancelConfirmed;
exports.expireHold = expireHold;

// Runs every few seconds from server.js
exports.ticketToken = ticketToken;

exports.releaseExpiredHolds = async () => {
  const stale = await Booking.find({ status: "held", expiresAt: { $lte: new Date() } }).select("_id").lean();
  for (const { _id } of stale) await expireHold({ _id, expiresAt: { $lte: new Date() } });
  return stale.length;
};

// ---------------------------------------------------------------------------
// POST /api/bookings - reserve seats/tickets for HOLD_MINUTES while you check out
//   seated event:  { eventId, seatIds: [...] }
//   general event: { eventId, quantity: 3 }
// The important part: we can NEVER sell a seat twice, or more tickets than the capacity.
exports.createBooking = async (req, res) => {
  const { eventId } = req.body;
  if (!eventId || !isId(eventId)) {
    return res.status(400).json({ msg: "A valid eventId is required" });
  }

  try {
    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ msg: "Event not found" });
    if (event.date < new Date()) {
      return res.status(400).json({ msg: "This event has already happened" });
    }
    if (event.status === "cancelled") {
      return res.status(410).json({ msg: "This event was cancelled by the organizer" });
    }
    if (event.salesOpen === false) {
      return res.status(409).json({ msg: "Ticket sales for this event are paused right now", code: "SALES_PAUSED" });
    }

    // Starting a new checkout for this event replaces any earlier unfinished one
    const earlier = await Booking.find({ user: req.user.id, event: event._id, status: "held" }).select("_id").lean();
    for (const { _id } of earlier) await expireHold({ _id });

    const hold = { status: "held", expiresAt: new Date(Date.now() + HOLD_MINUTES * 60000) };
    // "await" so errors thrown inside land in the catch below
    if (event.seatingType === "general") return await bookGeneral(req, res, event, hold);
    return await bookSeats(req, res, event, hold);
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// General admission: just a number of tickets, limited by capacity
async function bookGeneral(req, res, event, hold) {
  const quantity = Number(req.body.quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_PER_BOOKING) {
    return res.status(400).json({ msg: `You can book 1 to ${MAX_PER_BOOKING} tickets at a time` });
  }

  // ATOMIC: only add the tickets if there is still room for all of them.
  const updated = await Event.findOneAndUpdate(
    { _id: event._id, ticketsSold: { $lte: event.capacity - quantity } },
    { $inc: { ticketsSold: quantity } },
    { returnDocument: "after" }
  );
  if (!updated) {
    const fresh = await Event.findById(event._id).select("capacity ticketsSold");
    const left = Math.max(0, fresh.capacity - fresh.ticketsSold);
    return res.status(409).json({
      msg: left === 0 ? "Sorry, this event is sold out" : `Only ${left} ticket${left === 1 ? "" : "s"} left`,
      available: left,
    });
  }

  try {
    const booking = await Booking.create({
      user: req.user.id, event: event._id, seats: [], quantity, total: quantity * event.price, ...hold,
    });
    res.status(201).json(booking);
  } catch (err) {
    await Event.updateOne({ _id: event._id }, { $inc: { ticketsSold: -quantity } }).catch(() => {});
    throw err;
  }
}

// Seated: pick exact seats
async function bookSeats(req, res, event, hold) {
  const { seatIds } = req.body;
  if (!Array.isArray(seatIds) || seatIds.length === 0) {
    return res.status(400).json({ msg: "Please choose at least one seat" });
  }
  const uniqueSeatIds = [...new Set(seatIds.map(String))];
  if (uniqueSeatIds.length > MAX_PER_BOOKING) {
    return res.status(400).json({ msg: `You can book max ${MAX_PER_BOOKING} seats at a time` });
  }
  if (!uniqueSeatIds.every(isId)) {
    return res.status(400).json({ msg: "Invalid seat id" });
  }

  const lockedSeats = [];
  const release = () =>
    Seat.updateMany({ _id: { $in: lockedSeats }, bookedBy: req.user.id }, { status: "available", bookedBy: null });
  try {
    for (const seatId of uniqueSeatIds) {
      // ATOMIC: take the seat only if it is still "available", in ONE step
      const seat = await Seat.findOneAndUpdate(
        { _id: seatId, event: event._id, status: "available" },
        { status: "booked", bookedBy: req.user.id },
        { returnDocument: "after" }
      );
      if (!seat) {
        await release(); // all-or-nothing
        return res.status(409).json({ msg: "One or more seats are not available", seatId });
      }
      lockedSeats.push(seat._id);
    }

    const booking = await Booking.create({
      user: req.user.id, event: event._id, seats: lockedSeats,
      quantity: lockedSeats.length, total: lockedSeats.length * event.price, ...hold,
    });
    res.status(201).json(booking);
  } catch (err) {
    await release().catch(() => {});
    throw err;
  }
}

// True if the booking's event has been cancelled
async function eventCancelled(bookingId) {
  const b = await Booking.findById(bookingId).select("event").populate("event", "status").lean();
  return b?.event?.status === "cancelled";
}
exports.eventCancelled = eventCancelled;

// Loads one of your own bookings, or sends 404
async function ownBooking(req, res) {
  if (!isId(req.params.id)) { res.status(404).json({ msg: "Booking not found" }); return null; }
  const booking = await Booking.findById(req.params.id)
    .populate("event", "title venue date seatingType price category imageUrl status cancelReason")
    .populate("seats", "row number");
  if (!booking || String(booking.user) !== String(req.user.id)) {
    res.status(404).json({ msg: "Booking not found" });
    return null;
  }
  return booking;
}

const publicBooking = (b) => {
  const o = b.toObject ? b.toObject() : b;
  o.quantity = o.quantity || o.seats.length;
  if (o.status === "confirmed") o.ticketToken = ticketToken(o._id);
  return o;
};

// GET /api/bookings/:id - one booking (checkout page and ticket page)
exports.getBooking = async (req, res) => {
  try {
    let booking = await ownBooking(req, res);
    if (!booking) return;
    if (booking.status === "held" && booking.expiresAt <= new Date()) {
      await expireHold({ _id: booking._id, expiresAt: { $lte: new Date() } });
      booking = await ownBooking(req, res);
      if (!booking) return;
    }
    res.json({ ...publicBooking(booking), serverNow: new Date() });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// POST /api/bookings/:id/confirm - finish checkout { name, email, phone }
// Only for free bookings; paid ones go through POST /:id/pay (see paymentController)
exports.confirmBooking = async (req, res) => {
  try {
    if (isId(req.params.id)) {
      const b = await Booking.findOne({ _id: req.params.id, user: req.user.id }).select("total status");
      if (b && b.status === "held" && b.total > 0) {
        return res.status(402).json({ msg: "Please pay to confirm this booking" });
      }
    }
    const name = String(req.body.name || "").trim().slice(0, 100);
    const email = String(req.body.email || "").trim().slice(0, 200);
    const phone = String(req.body.phone || "").trim().slice(0, 30);
    if (!name || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ msg: "Please enter the attendee's name and a valid email" });
    }
    if (!isId(req.params.id)) return res.status(404).json({ msg: "Booking not found" });

    if (await eventCancelled(req.params.id)) {
      await expireHold({ _id: req.params.id, user: req.user.id });
      return res.status(410).json({ msg: "This event was cancelled by the organizer" });
    }

    // ATOMIC: only a hold that is still yours and still valid can be confirmed
    const confirmed = await Booking.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id, status: "held", expiresAt: { $gt: new Date() } },
      { status: "confirmed", confirmedAt: new Date(), attendee: { name, email, phone }, "payment.status": "free", $unset: { expiresAt: 1 } },
      { returnDocument: "after" }
    );
    if (!confirmed) {
      const b = await Booking.findOne({ _id: req.params.id, user: req.user.id }).select("status");
      if (!b) return res.status(404).json({ msg: "Booking not found" });
      if (b.status === "confirmed") return res.status(409).json({ msg: "This booking is already confirmed" });
      return res.status(410).json({ msg: "Your 10 minutes ran out, so the seats were released. Please pick them again." });
    }
    notify.bookingConfirmed(confirmed._id, ticketToken(confirmed._id));
    const full = await ownBooking(req, res);
    if (full) res.json(publicBooking(full));
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// PATCH /api/bookings/:id/release - give up a hold (e.g. "Change seats")
exports.releaseBooking = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ msg: "Booking not found" });
    const b = await expireHold({ _id: req.params.id, user: req.user.id });
    res.json({ released: !!b });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// GET /api/bookings/my - logged-in user's tickets (finished or still checking out)
exports.getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({
      user: req.user.id,
      $or: [{ status: { $in: ["confirmed", "cancelled"] } }, { status: "held", expiresAt: { $gt: new Date() } }],
    })
      .sort({ createdAt: -1 })
      .populate("event", "title venue date seatingType category imageUrl status")
      .populate("seats", "row number")
      .lean();
    for (const b of bookings) b.quantity = b.quantity || b.seats.length;
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// PATCH /api/bookings/:id/cancel - cancel your own booking and free its seats/tickets
exports.cancelBooking = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ msg: "Booking not found" });

    const booking = await Booking.findById(req.params.id).populate("event", "date seatingType");
    if (!booking || String(booking.user) !== String(req.user.id)) {
      return res.status(404).json({ msg: "Booking not found" });
    }
    if (booking.event && booking.event.date < new Date()) {
      return res.status(400).json({ msg: "Can't cancel a booking for a past event" });
    }
    if (booking.checkedInAt) {
      return res.status(400).json({ msg: "This ticket has already been used at the entrance" });
    }

    const result = await cancelConfirmed(booking, { by: "user", filter: { checkedInAt: null } });
    if (!result) return res.status(400).json({ msg: "This booking can't be cancelled" });
    const { refund } = result;

    notify.bookingCancelled(booking._id, refund);
    const fresh = await Booking.findById(booking._id).lean();
    res.json({ ...fresh, refund });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// POST /api/bookings/check-in { token } - organizer scans a ticket at the door
exports.checkIn = async (req, res) => {
  try {
    const id = readToken(req.body.token);
    if (!id) return res.status(400).json({ msg: "This isn't a valid ticket code", result: "invalid" });

    const booking = await Booking.findById(id)
      .populate("event", "title date organizer")
      .populate("seats", "row number")
      .lean();
    if (!booking || !booking.event) return res.status(404).json({ msg: "Ticket not found", result: "invalid" });
    if (String(booking.event.organizer) !== String(req.user.id)) {
      return res.status(403).json({ msg: "This ticket is for an event you don't organize", result: "invalid" });
    }

    const info = {
      bookingId: booking._id,
      event: booking.event.title,
      attendee: booking.attendee?.name || "",
      seats: booking.seats.map((s) => `${s.row}${s.number}`),
      quantity: booking.quantity || booking.seats.length,
    };
    if (booking.status !== "confirmed") {
      return res.status(409).json({ msg: `This booking was ${booking.status}`, result: "invalid", ...info });
    }

    // ATOMIC: a ticket can only be let in once
    const updated = await Booking.findOneAndUpdate(
      { _id: id, status: "confirmed", checkedInAt: null },
      { checkedInAt: new Date() },
      { returnDocument: "after" }
    );
    if (!updated) {
      const again = await Booking.findById(id).select("checkedInAt").lean();
      return res.status(409).json({ msg: "Already checked in", result: "used", checkedInAt: again.checkedInAt, ...info });
    }
    res.json({ msg: "Valid ticket", result: "ok", checkedInAt: updated.checkedInAt, ...info });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

const mongoose = require("mongoose");
const Event = require("../models/Event");
const Seat = require("../models/Seat");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const notify = require("../mail/notify");

const MAX_CAPACITY = 100000;

// Adds totals that work the same for both kinds of event
const withCounts = (ev, bookedSeats) => {
  const seated = ev.seatingType !== "general";
  const total = seated ? ev.rows * ev.seatsPerRow : ev.capacity;
  const sold = seated ? bookedSeats : ev.ticketsSold || 0;
  return { ...ev, seatingType: seated ? "seated" : "general", totalTickets: total, soldTickets: sold, available: total - sold };
};

// POST /api/events  (organizer only)
// seatingType "seated":  creates the event AND all its seats (rows A, B, C... x seatsPerRow)
// seatingType "general": no seats, just a capacity (e.g. a standing concert)
exports.createEvent = async (req, res) => {
  let event;
  try {
    const { title, description, venue, date } = req.body;
    const seatingType = req.body.seatingType === "general" ? "general" : "seated";
    const price = Number(req.body.price);

    if (!title || !venue || !date || req.body.price == null) {
      return res.status(400).json({ msg: "Please fill all required fields" });
    }
    if (!Number.isFinite(price) || price < 0) {
      return res.status(400).json({ msg: "Price must be 0 or more" });
    }
    const when = new Date(date);
    if (isNaN(when) || when < new Date()) {
      return res.status(400).json({ msg: "Date must be a valid date in the future" });
    }

    const category = Event.CATEGORIES.includes(req.body.category) ? req.body.category : "Other";
    const imageUrl = String(req.body.imageUrl || "").trim();
    if (imageUrl && (imageUrl.length > 1000 || !/^https?:\/\/\S+$/i.test(imageUrl))) {
      return res.status(400).json({ msg: "The image link must start with http:// or https://" });
    }

    const base = { title, description, venue, date: when, price, seatingType, category, imageUrl, organizer: req.user.id };

    if (seatingType === "general") {
      const capacity = Number(req.body.capacity);
      if (!Number.isInteger(capacity) || capacity < 1 || capacity > MAX_CAPACITY) {
        return res.status(400).json({ msg: `Capacity must be a whole number from 1 to ${MAX_CAPACITY}` });
      }
      event = await Event.create({ ...base, capacity });
      return res.status(201).json({ event, totalTickets: capacity });
    }

    const rows = Number(req.body.rows);
    const seatsPerRow = Number(req.body.seatsPerRow);
    if (!Number.isInteger(rows) || !Number.isInteger(seatsPerRow) ||
        rows < 1 || rows > 26 || seatsPerRow < 1 || seatsPerRow > 50) {
      return res.status(400).json({ msg: "Rows must be 1-26 and seats per row 1-50" });
    }

    event = await Event.create({ ...base, rows, seatsPerRow });

    // Generate seats: A1, A2 ... B1, B2 ...
    const seats = [];
    for (let r = 0; r < rows; r++) {
      const rowLetter = String.fromCharCode(65 + r); // 65 = "A"
      for (let n = 1; n <= seatsPerRow; n++) {
        seats.push({ event: event._id, row: rowLetter, number: n });
      }
    }
    await Seat.insertMany(seats);

    res.status(201).json({ event, totalTickets: seats.length });
  } catch (err) {
    // Don't leave an event with no (or only some) seats behind
    if (event) {
      await Seat.deleteMany({ event: event._id }).catch(() => {});
      await Event.deleteOne({ _id: event._id }).catch(() => {});
    }
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// Booked-seat counts for many seated events in one query
const bookedCounts = async (eventIds) => {
  if (!eventIds.length) return {};
  const rows = await Seat.aggregate([
    { $match: { event: { $in: eventIds }, status: "booked" } },
    { $group: { _id: "$event", n: { $sum: 1 } } },
  ]);
  return Object.fromEntries(rows.map((r) => [String(r._id), r.n]));
};

// GET /api/events  (public) - upcoming events with how many tickets are left
exports.getEvents = async (req, res) => {
  try {
    const events = await Event.find({ date: { $gte: new Date() }, status: { $ne: "cancelled" } })
      .sort({ date: 1 })
      .populate("organizer", "name")
      .lean();
    const counts = await bookedCounts(events.filter((e) => e.seatingType !== "general").map((e) => e._id));
    res.json(events.map((ev) => withCounts(ev, counts[String(ev._id)] || 0)));
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// GET /api/events/:id  (public) - event details (+ all seats for a seated event)
exports.getEventById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ msg: "Event not found" });
    }
    const event = await Event.findById(req.params.id).populate("organizer", "name").lean();
    if (!event) return res.status(404).json({ msg: "Event not found" });

    if (event.seatingType === "general") {
      return res.json({ event: withCounts(event, 0), seats: [] });
    }

    const seats = await Seat.find({ event: event._id })
      .select("row number status")
      .sort({ row: 1, number: 1 });
    const booked = seats.filter((s) => s.status === "booked").length;

    res.json({ event: withCounts(event, booked), seats });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// GET /api/events/organizer/mine  (organizer only) - my events with sales
exports.getMyEvents = async (req, res) => {
  try {
    const events = await Event.find({ organizer: req.user.id }).sort({ date: 1 }).lean();
    const counts = await bookedCounts(events.filter((e) => e.seatingType !== "general").map((e) => e._id));
    // Money from bookings that are still confirmed (cancelled ones were refunded)
    const money = await Booking.aggregate([
      { $match: { event: { $in: events.map((e) => e._id) }, status: "confirmed" } },
      { $group: { _id: "$event", revenue: { $sum: "$total" }, tickets: { $sum: "$quantity" } } },
    ]);
    const byEvent = Object.fromEntries(money.map((m) => [String(m._id), m]));
    res.json(events.map((ev) => ({
      ...withCounts(ev, counts[String(ev._id)] || 0),
      revenue: byEvent[String(ev._id)]?.revenue || 0,
      confirmedTickets: byEvent[String(ev._id)]?.tickets || 0,
    })));
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// ---------------------------------------------------------------------------
// Organizer tools for one event. All of these need the organizer who owns it.

const MAX_TEXT = { title: 120, description: 3000, venue: 200 };
const clean = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);

// Loads the event if it belongs to the logged-in organizer, or sends 404
async function ownEvent(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) { res.status(404).json({ msg: "Event not found" }); return null; }
  const event = await Event.findById(req.params.id);
  if (!event || String(event.organizer) !== String(req.user.id)) {
    res.status(404).json({ msg: "Event not found" });
    return null;
  }
  return event;
}

// Same minute? (Forms only have minutes, so a seconds-only difference isn't a real change)
const sameTime = (a, b) => Math.floor(new Date(a).getTime() / 60000) === Math.floor(new Date(b).getTime() / 60000);

// Everyone holding a confirmed ticket, for emails
const confirmedBookingIds = async (eventId) =>
  (await Booking.find({ event: eventId, status: "confirmed" }).select("_id").lean()).map((b) => b._id);

// PATCH /api/events/:id  - edit details.
// Seat maps (rows/seats per row) and the ticket type can't change once created,
// because people may already hold those seats. Price changes only affect new bookings.
// If the date, time or venue changes, every ticket holder gets an email.
exports.updateEvent = async (req, res) => {
  try {
    const event = await ownEvent(req, res);
    if (!event) return;
    if (event.status === "cancelled") return res.status(400).json({ msg: "This event was cancelled and can't be edited" });
    if (event.date < new Date()) return res.status(400).json({ msg: "This event has already happened" });

    const b = req.body;
    const update = {};
    for (const key of ["title", "description", "venue"]) {
      if (b[key] === undefined) continue;
      const v = clean(b[key], MAX_TEXT[key]);
      if (key !== "description" && !v) return res.status(400).json({ msg: `The ${key} can't be empty` });
      update[key] = v ?? "";
    }
    if (b.date !== undefined && !sameTime(b.date, event.date)) {
      const when = new Date(b.date);
      if (isNaN(when) || when < new Date()) return res.status(400).json({ msg: "Date must be a valid date in the future" });
      update.date = when;
    }
    if (b.price !== undefined) {
      const price = Number(b.price);
      if (!Number.isFinite(price) || price < 0) return res.status(400).json({ msg: "Price must be 0 or more" });
      update.price = price;
    }
    if (b.category !== undefined) {
      if (!Event.CATEGORIES.includes(b.category)) return res.status(400).json({ msg: "Unknown category" });
      update.category = b.category;
    }
    if (b.imageUrl !== undefined) {
      const imageUrl = String(b.imageUrl || "").trim();
      if (imageUrl && (imageUrl.length > 1000 || !/^https?:\/\/\S+$/i.test(imageUrl))) {
        return res.status(400).json({ msg: "The image link must start with http:// or https://" });
      }
      update.imageUrl = imageUrl;
    }

    let saved;
    if (b.capacity !== undefined && event.seatingType === "general") {
      const capacity = Number(b.capacity);
      if (!Number.isInteger(capacity) || capacity < 1 || capacity > MAX_CAPACITY) {
        return res.status(400).json({ msg: `Capacity must be a whole number from 1 to ${MAX_CAPACITY}` });
      }
      // ATOMIC: can't shrink below what's already sold (or held in checkouts)
      saved = await Event.findOneAndUpdate(
        { _id: event._id, ticketsSold: { $lte: capacity } },
        { $set: { ...update, capacity } },
        { returnDocument: "after" }
      );
      if (!saved) {
        const fresh = await Event.findById(event._id).select("ticketsSold");
        return res.status(400).json({ msg: `${fresh.ticketsSold} tickets are already sold or being bought, so capacity can't go below that` });
      }
    } else {
      saved = await Event.findByIdAndUpdate(event._id, { $set: update }, { returnDocument: "after" });
    }

    // Tell ticket holders about changes that affect them
    const changes = [];
    if (update.date && !sameTime(update.date, event.date)) changes.push({ what: "When", from: event.date, to: saved.date, isDate: true });
    if (update.venue && update.venue !== event.venue) changes.push({ what: "Where", from: event.venue, to: saved.venue });
    let notified = 0;
    if (changes.length) {
      const ids = await confirmedBookingIds(event._id);
      ids.forEach((id) => notify.eventChanged(id, changes));
      notified = ids.length;
    }

    res.json({ event: saved, notified });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// PATCH /api/events/:id/sales   body: { open: true | false }
exports.setSales = async (req, res) => {
  try {
    const event = await ownEvent(req, res);
    if (!event) return;
    if (event.status === "cancelled") return res.status(400).json({ msg: "This event was cancelled" });
    if (typeof req.body.open !== "boolean") return res.status(400).json({ msg: "open must be true or false" });
    event.salesOpen = req.body.open;
    await event.save();
    res.json({ salesOpen: event.salesOpen });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// POST /api/events/:id/cancel   body: { reason }
// Cancels the event, cancels and refunds every booking, and emails everyone.
exports.cancelEvent = async (req, res) => {
  try {
    const event = await ownEvent(req, res);
    if (!event) return;
    if (event.date < new Date()) return res.status(400).json({ msg: "This event has already happened" });
    const reason = clean(req.body.reason, 500) || "";

    // ATOMIC: only one cancel request does the work
    const flipped = await Event.findOneAndUpdate(
      { _id: event._id, status: { $ne: "cancelled" } },
      { status: "cancelled", cancelledAt: new Date(), cancelReason: reason, salesOpen: false },
      { returnDocument: "after" }
    );
    if (!flipped) return res.status(409).json({ msg: "This event is already cancelled" });

    // Lazy require: bookingController loads paymentController, which is fine here
    const { cancelConfirmed, expireHold } = require("./bookingController");
    const summary = { bookings: 0, refunded: 0, refundedAmount: 0, refundFailed: 0 };

    // Two passes, in case a checkout finished while the first pass was running
    for (let pass = 0; pass < 2; pass++) {
      const holds = await Booking.find({ event: event._id, status: "held" }).select("_id").lean();
      for (const h of holds) await expireHold({ _id: h._id });

      const confirmed = await Booking.find({ event: event._id, status: "confirmed" });
      for (const b of confirmed) {
        const result = await cancelConfirmed(b, { by: "organizer", reason });
        if (!result) continue;
        summary.bookings++;
        if (result.refund?.ok) { summary.refunded++; summary.refundedAmount += result.refund.amount; }
        else if (result.refund) summary.refundFailed++;
        notify.eventCancelled(b._id, result.refund, reason);
      }
    }

    res.json({ event: flipped, ...summary });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// GET /api/events/:id/stats - sales dashboard for one event
exports.getEventStats = async (req, res) => {
  try {
    const event = await ownEvent(req, res);
    if (!event) return;
    const ev = event.toObject();
    const seated = ev.seatingType !== "general";

    const [byStatus] = await Booking.aggregate([
      { $match: { event: event._id } },
      {
        $group: {
          _id: null,
          confirmedBookings: { $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0] } },
          confirmedTickets: { $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, "$quantity", 0] } },
          revenue: { $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, "$total", 0] } },
          heldTickets: { $sum: { $cond: [{ $eq: ["$status", "held"] }, "$quantity", 0] } },
          cancelledBookings: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
          checkedInBookings: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "confirmed"] }, { $ne: [{ $ifNull: ["$checkedInAt", null] }, null] }] }, 1, 0] } },
          checkedInTickets: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "confirmed"] }, { $ne: [{ $ifNull: ["$checkedInAt", null] }, null] }] }, "$quantity", 0] } },
        },
      },
    ]);
    const s = byStatus || { confirmedBookings: 0, confirmedTickets: 0, revenue: 0, heldTickets: 0, cancelledBookings: 0, checkedInBookings: 0, checkedInTickets: 0 };

    const bookingIds = (await Booking.find({ event: event._id }).select("_id").lean()).map((b) => b._id);
    const [refunds] = await Payment.aggregate([
      { $match: { booking: { $in: bookingIds }, status: "refunded" } },
      { $group: { _id: null, amount: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]);

    // Tickets sold per day for the last 14 days (by the day the booking was confirmed)
    const since = new Date(Date.now() - 13 * 86400000);
    since.setHours(0, 0, 0, 0);
    const daily = await Booking.aggregate([
      { $match: { event: event._id, status: { $in: ["confirmed", "cancelled"] }, confirmedAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$confirmedAt", timezone: process.env.TZ_DISPLAY || "Asia/Kolkata" } },
          tickets: { $sum: "$quantity" },
        },
      },
    ]);
    const perDay = Object.fromEntries(daily.map((d) => [d._id, d.tickets]));
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toLocaleDateString("en-CA", { timeZone: process.env.TZ_DISPLAY || "Asia/Kolkata" });
      days.push({ day: key, tickets: perDay[key] || 0 });
    }

    const booked = seated ? await Seat.countDocuments({ event: event._id, status: "booked" }) : 0;
    res.json({
      event: withCounts(ev, booked),
      ...s,
      refundedAmount: (refunds?.amount || 0) / 100,
      refundCount: refunds?.count || 0,
      days,
    });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// Rows for the attendee list and its CSV download
async function attendeeRows(eventId) {
  const bookings = await Booking.find({ event: eventId, status: { $in: ["confirmed", "cancelled"] } })
    .sort({ confirmedAt: 1, createdAt: 1 })
    .populate("user", "name email")
    .populate("seats", "row number")
    .lean();
  return bookings.map((b) => ({
    bookingId: b._id,
    code: `#${String(b._id).slice(-6).toUpperCase()}`,
    name: b.attendee?.name || b.user?.name || "",
    email: b.attendee?.email || "",
    phone: b.attendee?.phone || "",
    bookedBy: b.user?.email || "",
    seats: b.seats.map((x) => `${x.row}${x.number}`).sort((x, y) => x.localeCompare(y, undefined, { numeric: true })),
    quantity: b.quantity || b.seats.length,
    total: b.total,
    payment: b.payment?.status || "unpaid",
    status: b.status,
    checkedInAt: b.checkedInAt || null,
    bookedAt: b.confirmedAt || b.createdAt,
  }));
}

// GET /api/events/:id/attendees
exports.getAttendees = async (req, res) => {
  try {
    const event = await ownEvent(req, res);
    if (!event) return;
    res.json(await attendeeRows(event._id));
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// One CSV cell. Cells starting with = + - @ are prefixed with ' so Excel
// doesn't run them as formulas (someone could type a formula as their name).
const csvCell = (v) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// GET /api/events/:id/attendees.csv - download for Excel / Google Sheets
exports.getAttendeesCsv = async (req, res) => {
  try {
    const event = await ownEvent(req, res);
    if (!event) return;
    const rows = await attendeeRows(event._id);
    const when = (d) => (d ? new Date(d).toLocaleString("en-IN", { timeZone: process.env.TZ_DISPLAY || "Asia/Kolkata" }) : "");
    const header = ["Booking", "Name", "Email", "Phone", "Booked by", "Seats", "Tickets", "Amount (INR)", "Payment", "Status", "Checked in", "Booked at"];
    const lines = [header, ...rows.map((r) => [
      r.code, r.name, r.email, r.phone, r.bookedBy, r.seats.join(" "), r.quantity, r.total, r.payment, r.status,
      when(r.checkedInAt), when(r.bookedAt),
    ])].map((cols) => cols.map(csvCell).join(","));

    const safeName = event.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60) || "event";
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}-attendees.csv"`);
    res.send("\uFEFF" + lines.join("\r\n")); // BOM so Excel reads ₹ and names correctly
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

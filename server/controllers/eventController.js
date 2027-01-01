const mongoose = require("mongoose");
const Event = require("../models/Event");
const Seat = require("../models/Seat");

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
    const events = await Event.find({ date: { $gte: new Date() } })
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
    res.json(events.map((ev) => withCounts(ev, counts[String(ev._id)] || 0)));
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

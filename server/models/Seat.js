const mongoose = require("mongoose");

const seatSchema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
  row: { type: String, required: true },    // "A", "B", ...
  number: { type: Number, required: true }, // 1, 2, 3 ...
  status: { type: String, enum: ["available", "booked"], default: "available" },
  bookedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
});

// The same seat can't exist twice for one event
seatSchema.index({ event: 1, row: 1, number: 1 }, { unique: true });

module.exports = mongoose.model("Seat", seatSchema);

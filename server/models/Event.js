const mongoose = require("mongoose");

// Two kinds of events:
//  - "seated":  a seat map (rows x seatsPerRow); people pick exact seats
//  - "general": general admission (e.g. a concert); no seats, just a capacity
const isSeated = function () { return this.seatingType === "seated"; };
const isGeneral = function () { return this.seatingType === "general"; };

const CATEGORIES = ["Music", "Comedy", "Theatre", "Sports", "Workshop", "Festival", "Other"];

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: String,
    venue: { type: String, required: true },
    date: { type: Date, required: true },
    price: { type: Number, required: true },
    seatingType: { type: String, enum: ["seated", "general"], default: "seated" },
    category: { type: String, enum: CATEGORIES, default: "Other" },
    imageUrl: { type: String, default: "" }, // cover picture (a public https link)

    // seated events
    rows: { type: Number, required: isSeated },        // e.g. 10 -> rows A..J
    seatsPerRow: { type: Number, required: isSeated }, // e.g. 12

    // general admission events
    capacity: { type: Number, required: isGeneral },
    ticketsSold: { type: Number, default: 0 },

    organizer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    // "cancelled" events are hidden from the listing; every booking is cancelled and refunded
    status: { type: String, enum: ["active", "cancelled"], default: "active" },
    cancelledAt: Date,
    cancelReason: String,
    // The organizer can pause ticket sales without cancelling the event
    salesOpen: { type: Boolean, default: true },
    // Sample events added by scripts/seedDemo.js (so they can be removed again)
    demo: Boolean,
  },
  { timestamps: true }
);

module.exports = mongoose.model("Event", eventSchema);
module.exports.CATEGORIES = CATEGORIES;

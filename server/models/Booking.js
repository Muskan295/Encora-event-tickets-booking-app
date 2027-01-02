const mongoose = require("mongoose");

// A booking starts as a short "held" reservation while the person checks out.
// Confirming it makes it a real ticket; if nobody confirms in time it "expires"
// and its seats/tickets go back on sale.
const bookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
    seats: [{ type: mongoose.Schema.Types.ObjectId, ref: "Seat" }], // empty for general admission
    quantity: { type: Number, min: 1 },                             // number of tickets
    total: { type: Number, required: true },
    status: { type: String, enum: ["held", "confirmed", "cancelled", "expired"], default: "confirmed" },
    expiresAt: Date,        // only for "held"
    confirmedAt: Date,
    attendee: { name: String, email: String, phone: String },
    checkedInAt: Date,      // set when the QR code is scanned at the door
    cancelledAt: Date,
    cancelledBy: { type: String, enum: ["user", "organizer"] },
    cancelReason: String,   // shown to the ticket holder when the organizer cancels the event

    // Summary of how this booking was paid (details of each attempt are in Payment)
    payment: {
      status: { type: String, enum: ["unpaid", "free", "paid", "refunded", "refund_failed"], default: "unpaid" },
      provider: String,
      paymentId: String,
      method: String,
      paidAt: Date,
      refundId: String,
      refundedAt: Date,
    },
  },
  { timestamps: true }
);

bookingSchema.index({ status: 1, expiresAt: 1 });
bookingSchema.index({ event: 1, status: 1 });

module.exports = mongoose.model("Booking", bookingSchema);

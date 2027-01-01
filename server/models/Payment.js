const mongoose = require("mongoose");

// One attempt to pay for a booking. A booking can have several (e.g. the
// first card failed, the second worked); at most one ends up "paid".
// Amounts are in paise (₹1 = 100 paise), like Razorpay.
const paymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    provider: { type: String, enum: ["mock", "razorpay"], required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: "INR" },
    orderId: { type: String, required: true, unique: true }, // gateway's order id
    paymentId: String,                                       // gateway's payment id, once paid
    method: String,                                          // upi / card / netbanking
    status: {
      type: String,
      enum: ["created", "paid", "failed", "refunded", "refund_failed"],
      default: "created",
    },
    failureReason: String,
    paidAt: Date,
    refundId: String,
    refundedAt: Date,
  },
  { timestamps: true }
);

paymentSchema.index({ booking: 1, status: 1 });

module.exports = mongoose.model("Payment", paymentSchema);

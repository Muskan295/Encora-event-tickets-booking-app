const mongoose = require("mongoose");

// A normal user can apply to become an organizer; an admin approves or rejects it
const organizerRequestSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ["none", "pending", "approved", "rejected"], default: "none" },
    organization: String, // company / club / college name
    phone: String,
    message: String,      // what kind of events they run
    requestedAt: Date,
    reviewedAt: Date,
    reviewNote: String,   // admin's reason, shown to the applicant
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true }, // stored hashed
    role: { type: String, enum: ["user", "organizer", "admin"], default: "user" },
    organizerRequest: { type: organizerRequestSchema, default: () => ({}) },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);

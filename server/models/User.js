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
    // Saved in Settings: phone fills in checkout, city puts local events first
    phone: { type: String, trim: true },
    city: { type: String, trim: true },

    // New accounts start at false and must click the link in their email.
    // No default on purpose: accounts made before this existed have no value
    // and count as verified, so nobody who already signed up gets locked out.
    emailVerified: Boolean,
    passwordChangedAt: Date, // tokens issued before this stop working
    tokensValidFrom: Date,   // set by "log out everywhere": same effect without a new password

    // Wrong passwords in a row. After too many the account is locked for a while.
    failedLogins: { count: { type: Number, default: 0 }, lockedUntil: Date },

    // One-time links. Only a SHA-256 hash of the token is stored, so someone
    // who reads the database still can't use a link.
    verifyToken: { hash: String, expiresAt: Date, sentAt: Date },
    resetToken: { hash: String, expiresAt: Date, sentAt: Date },
  },
  { timestamps: true }
);

userSchema.index({ "verifyToken.hash": 1 }, { sparse: true });
userSchema.index({ "resetToken.hash": 1 }, { sparse: true });

module.exports = mongoose.model("User", userSchema);

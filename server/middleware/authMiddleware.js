const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Checks "Authorization: Bearer <token>" and puts the user on req.user.
// The role is read fresh from the database, so when an admin approves someone
// as an organizer it works straight away, without logging in again.
exports.protect = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ msg: "Not logged in" });
  }
  let payload;
  try {
    payload = jwt.verify(header.split(" ")[1], process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ msg: "Invalid or expired token" });
  }
  try {
    const user = await User.findById(payload.id).select("role emailVerified passwordChangedAt");
    if (!user) return res.status(401).json({ msg: "Account no longer exists" });
    // Changing the password logs out every token made before the change
    if (user.passwordChangedAt && payload.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
      return res.status(401).json({ msg: "Your password was changed. Please log in again." });
    }
    req.user = { id: String(user._id), role: user.role, emailVerified: user.emailVerified !== false };
    next();
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// Only organizers can pass
exports.organizerOnly = (req, res, next) => {
  if (req.user.role !== "organizer") {
    return res.status(403).json({ msg: "Organizers only" });
  }
  next();
};

// Only admins can pass
exports.adminOnly = (req, res, next) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ msg: "Admins only" });
  }
  next();
};

// Booking needs a confirmed email, so tickets and receipts reach a real inbox
exports.verifiedOnly = (req, res, next) => {
  if (!req.user.emailVerified) {
    return res.status(403).json({
      msg: "Please confirm your email before booking. We sent you a link when you signed up.",
      code: "EMAIL_NOT_VERIFIED",
    });
  }
  next();
};

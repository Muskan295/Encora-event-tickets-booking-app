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
    const user = await User.findById(payload.id).select("role");
    if (!user) return res.status(401).json({ msg: "Account no longer exists" });
    req.user = { id: String(user._id), role: user.role };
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

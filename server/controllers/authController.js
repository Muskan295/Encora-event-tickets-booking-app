const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const createToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

// Only accept plain strings, so objects like { "$gt": "" } can't reach a query
const str = (v, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// What the client is allowed to see about a user
const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  organizerRequest: {
    status: u.organizerRequest?.status || "none",
    organization: u.organizerRequest?.organization,
    phone: u.organizerRequest?.phone,
    message: u.organizerRequest?.message,
    requestedAt: u.organizerRequest?.requestedAt,
    reviewedAt: u.organizerRequest?.reviewedAt,
    reviewNote: u.organizerRequest?.reviewNote,
  },
});

// Reads and checks the "apply to be an organizer" fields
const readApplication = (body) => {
  const organization = str(body.organization, 120);
  const phone = str(body.phone, 30);
  const message = str(body.message, 1000);
  if (!organization || !phone || !message) {
    return { error: "Organization, phone and a short description are required" };
  }
  if (!/^[+\d][\d\s-]{6,}$/.test(phone)) return { error: "Please enter a valid phone number" };
  return { organization, phone, message };
};

// POST /api/auth/register
// Everyone signs up as a normal user. If they tick "I organize events" the client
// also sends organization/phone/message, which files an organizer application
// for an admin to approve.
exports.register = async (req, res) => {
  try {
    const name = str(req.body.name, 100);
    const email = str(req.body.email, 200).toLowerCase();
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!name || !email || !password) {
      return res.status(400).json({ msg: "Name, email and password are required" });
    }
    if (password.length < 6) {
      return res.status(400).json({ msg: "Password must be at least 6 characters" });
    }

    let organizerRequest = { status: "none" };
    if (req.body.applyAsOrganizer) {
      const app = readApplication(req.body);
      if (app.error) return res.status(400).json({ msg: app.error });
      organizerRequest = { ...app, status: "pending", requestedAt: new Date() };
    }

    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ msg: "Email already registered" });

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashed, role: "user", organizerRequest });

    res.status(201).json({ token: createToken(user), user: publicUser(user) });
  } catch (err) {
    if (err.code === 11000) {
      // Unique index clash, e.g. two sign-ups with the same email at the same moment
      return res.status(400).json({ msg: "Email already registered" });
    }
    console.error("Register failed:", err.message);
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const email = str(req.body.email, 200).toLowerCase();
    const password = typeof req.body.password === "string" ? req.body.password : "";
    if (!email || !password) {
      return res.status(400).json({ msg: "Email and password are required" });
    }
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ msg: "Invalid email or password" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ msg: "Invalid email or password" });

    res.json({ token: createToken(user), user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// GET /api/auth/me  (needs token)
exports.me = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ msg: "User not found" });
    res.json(publicUser(user));
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// POST /api/auth/organizer-request  (needs token)
// A logged-in user applies (or re-applies after a rejection) to become an organizer
exports.requestOrganizer = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ msg: "User not found" });
    if (user.role !== "user") {
      return res.status(400).json({ msg: "Your account already has organizer access" });
    }
    if (user.organizerRequest?.status === "pending") {
      return res.status(400).json({ msg: "You already have an application waiting for review" });
    }

    const app = readApplication(req.body);
    if (app.error) return res.status(400).json({ msg: app.error });

    user.organizerRequest = { ...app, status: "pending", requestedAt: new Date() };
    await user.save();
    res.json(publicUser(user));
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

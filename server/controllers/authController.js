const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const notify = require("../mail/notify");

const VERIFY_HOURS = 24;
const RESET_MINUTES = 30;
const RESEND_GAP_MS = 60 * 1000; // at most one link email a minute per account

// A random one-time link token. The email gets `token`; the database only keeps `hash`.
const hashToken = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");
const newLinkToken = (ms) => {
  const token = crypto.randomBytes(32).toString("hex");
  return { token, saved: { hash: hashToken(token), expiresAt: new Date(Date.now() + ms), sentAt: new Date() } };
};
const validToken = (t) => typeof t === "string" && /^[a-f0-9]{64}$/.test(t);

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
  emailVerified: u.emailVerified !== false,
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
    const verify = newLinkToken(VERIFY_HOURS * 3600 * 1000);
    const user = await User.create({
      name, email, password: hashed, role: "user", organizerRequest,
      emailVerified: false, verifyToken: verify.saved,
    });
    notify.verifyEmail(user, verify.token);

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

// POST /api/auth/verify-email   body: { token }   (no login needed: it's the link from the email)
exports.verifyEmail = async (req, res) => {
  try {
    const { token } = req.body;
    if (!validToken(token)) return res.status(400).json({ msg: "This link isn't valid" });

    // ATOMIC: the link works once, and only before it expires
    const user = await User.findOneAndUpdate(
      { "verifyToken.hash": hashToken(token), "verifyToken.expiresAt": { $gt: new Date() } },
      { $set: { emailVerified: true }, $unset: { verifyToken: 1 } },
      { new: true }
    );
    if (!user) {
      return res.status(400).json({ msg: "This link has expired or was already used. Log in and ask for a new one." });
    }
    res.json({ user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// POST /api/auth/resend-verification  (needs token)
exports.resendVerification = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ msg: "User not found" });
    if (user.emailVerified !== false) return res.json({ msg: "Your email is already confirmed" });
    if (user.verifyToken?.sentAt && Date.now() - user.verifyToken.sentAt < RESEND_GAP_MS) {
      return res.status(429).json({ msg: "We just sent one. Please wait a minute before asking again." });
    }
    const verify = newLinkToken(VERIFY_HOURS * 3600 * 1000);
    user.verifyToken = verify.saved;
    await user.save();
    notify.verifyEmail(user, verify.token);
    res.json({ msg: `We've sent a new link to ${user.email}` });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// POST /api/auth/forgot-password   body: { email }
// Always gives the same answer, so nobody can use it to find out who has an account.
exports.forgotPassword = async (req, res) => {
  const answer = { msg: "If that email has an account, we've sent a link to reset the password." };
  try {
    const email = str(req.body.email, 200).toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ msg: "Please enter a valid email" });

    const reset = newLinkToken(RESET_MINUTES * 60 * 1000);
    // ATOMIC: only one link a minute, even if the button is pressed many times
    const user = await User.findOneAndUpdate(
      {
        email,
        $or: [{ "resetToken.sentAt": { $exists: false } }, { "resetToken.sentAt": { $lt: new Date(Date.now() - RESEND_GAP_MS) } }],
      },
      { $set: { resetToken: reset.saved } },
      { new: true }
    );
    if (user) notify.passwordReset(user, reset.token);
    res.json(answer);
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// POST /api/auth/reset-password   body: { token, password }
// Sets the new password, logs out every other device, and logs this one in.
exports.resetPassword = async (req, res) => {
  try {
    const { token } = req.body;
    const password = typeof req.body.password === "string" ? req.body.password : "";
    if (!validToken(token)) return res.status(400).json({ msg: "This link isn't valid" });
    if (password.length < 6) return res.status(400).json({ msg: "Password must be at least 6 characters" });

    const hashed = await bcrypt.hash(password, 10);
    // ATOMIC: a reset link works once, and only before it expires.
    // Opening the link also proves the person owns the email address.
    const user = await User.findOneAndUpdate(
      { "resetToken.hash": hashToken(token), "resetToken.expiresAt": { $gt: new Date() } },
      {
        $set: { password: hashed, passwordChangedAt: new Date(), emailVerified: true },
        $unset: { resetToken: 1, verifyToken: 1 },
      },
      { new: true }
    );
    if (!user) return res.status(400).json({ msg: "This link has expired or was already used. Please ask for a new one." });

    notify.passwordChanged(user);
    res.json({ token: createToken(user), user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

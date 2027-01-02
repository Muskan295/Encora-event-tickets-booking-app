require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const connectDB = require("./config/db");

const isProd = process.env.NODE_ENV === "production";

// Tokens are signed with JWT_SECRET, so a short or missing one lets people forge logins
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  const msg = "JWT_SECRET must be set to a random string of at least 32 characters.";
  if (isProd) { console.error(msg); process.exit(1); }
  console.warn(`Warning: ${msg}`);
}

const app = express();

// Behind a host's proxy (Render, Railway...), TRUST_PROXY=1 makes req.ip the visitor's real IP
if (process.env.TRUST_PROXY) {
  const v = process.env.TRUST_PROXY;
  app.set("trust proxy", /^\d+$/.test(v) ? Number(v) : v === "true" ? true : v);
}

// Middleware
app.use(helmet()); // safe default security headers
// Which websites may call this API from the browser. In development the client's
// dev server forwards /api, so this only matters once the site is live.
const allowed = (process.env.CORS_ORIGIN || process.env.CLIENT_URL || "").split(",").map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: isProd ? allowed : true }));
app.use(express.json({ limit: "100kb" })); // read JSON request bodies

// Routes
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/events", require("./routes/eventRoutes"));
app.use("/api/bookings", require("./routes/bookingRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));
app.use("/api/payments", require("./routes/paymentRoutes"));

// Health check
app.get("/", (req, res) => res.send("Ticketing API is running"));

// Unknown routes
app.use((req, res) => res.status(404).json({ msg: "Route not found" }));

// Last-resort error handler (e.g. malformed JSON body) so errors return JSON, not HTML
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  res.status(status).json({ msg: status === 500 ? "Server error" : err.message });
});

const PORT = process.env.PORT || 5000;

const { releaseExpiredHolds } = require("./controllers/bookingController");
const HOLD_SWEEP_MS = 15000;

connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  // Put seats from unfinished checkouts back on sale
  const sweep = () => releaseExpiredHolds().catch((e) => console.error("Hold sweep failed:", e.message));
  sweep();
  setInterval(sweep, HOLD_SWEEP_MS);
});

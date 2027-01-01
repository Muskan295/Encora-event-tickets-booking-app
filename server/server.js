require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

const app = express();

// Middleware
app.use(cors());
app.use(express.json()); // read JSON request bodies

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

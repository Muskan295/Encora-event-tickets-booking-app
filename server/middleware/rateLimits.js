const { rateLimit, ipKeyGenerator } = require("express-rate-limit");

// Limits how often one visitor can hit the sensitive auth routes, so nobody can
// guess passwords, spam sign-ups or flood someone's inbox with reset emails.
// Counts are kept in memory: fine for one server. If you ever run several
// copies of the server, switch to a shared store (e.g. rate-limit-redis).
//
// Behind a host like Render or Railway, set TRUST_PROXY=1 in .env so the
// visitor's real IP is used instead of the proxy's.
//
// RATE_LIMITS=off turns them off for automated tests (ignored in production).
const off = process.env.RATE_LIMITS === "off" && process.env.NODE_ENV !== "production";

const MIN = 60 * 1000;
const ip = (req) => ipKeyGenerator(req.ip || "");

function limiter({ windowMs, limit, msg, key = ip }) {
  if (off) return (req, res, next) => next();
  return rateLimit({
    windowMs,
    limit,
    keyGenerator: key,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ msg, code: "RATE_LIMITED" }),
  });
}

const emailKey = (req) =>
  `email:${typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : ""}`;

module.exports = {
  // Password guessing from one place (the per-account lock is in authController)
  login: limiter({ windowMs: 15 * MIN, limit: 20, msg: "Too many login attempts. Please wait 15 minutes and try again." }),
  register: limiter({ windowMs: 60 * MIN, limit: 10, msg: "Too many sign-ups from your network. Please try again in an hour." }),
  // Reset emails: per visitor, and per email address so one inbox can't be flooded
  forgotByIp: limiter({ windowMs: 15 * MIN, limit: 5, msg: "Too many reset requests. Please wait 15 minutes." }),
  forgotByEmail: limiter({ windowMs: 60 * MIN, limit: 3, key: emailKey, msg: "We've already sent several reset emails to this address. Please check your inbox or try again in an hour." }),
  // Links from emails (the tokens can't be guessed, this just stops hammering)
  links: limiter({ windowMs: 15 * MIN, limit: 30, msg: "Too many attempts. Please wait a few minutes." }),
  // Logged-in actions that check the current password
  account: limiter({ windowMs: 15 * MIN, limit: 10, key: (req) => `user:${req.user?.id || ip(req)}`, msg: "Too many attempts. Please wait 15 minutes." }),
};

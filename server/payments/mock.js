// A pretend payment gateway for development. No real money moves.
//
// It copies how Razorpay works, so the rest of the app doesn't change when we
// switch: the gateway signs "<orderId>|<paymentId>" with a secret, and our
// server checks that signature before confirming a booking. That way nobody
// can fake a successful payment by calling our API directly.
const crypto = require("crypto");

const secret = () => `${process.env.JWT_SECRET}:mock-payments`;
const rand = () => crypto.randomBytes(9).toString("base64url");

const signatureFor = (orderId, paymentId) =>
  crypto.createHmac("sha256", secret()).update(`${orderId}|${paymentId}`).digest("hex");

exports.createOrder = async ({ amount }) => {
  if (!Number.isInteger(amount) || amount < 100) throw new Error("Amount must be at least ₹1");
  return { orderId: `order_mock_${rand()}` };
};

exports.verifySignature = ({ orderId, paymentId, signature }) => {
  if (typeof signature !== "string" || !orderId || !paymentId) return false;
  const expected = Buffer.from(signatureFor(orderId, paymentId));
  const given = Buffer.from(signature);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
};

exports.refund = async () => ({ refundId: `rfnd_mock_${rand()}` });

// --- Only the mock has this: the "gateway" side of a payment -----------------
// Called by the demo payment popup. Razorpay does this part on its own servers.
exports.simulatePayment = ({ orderId, outcome }) => {
  if (outcome === "fail") return { ok: false, reason: "Payment declined by bank (demo)" };
  const paymentId = `pay_mock_${rand()}`;
  return { ok: true, paymentId, signature: signatureFor(orderId, paymentId) };
};

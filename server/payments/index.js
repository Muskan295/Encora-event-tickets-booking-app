// Payment gateway, chosen with PAYMENT_PROVIDER in .env (default: "mock").
//
// Every provider offers the same three functions, following Razorpay's flow:
//   createOrder({ amount, receipt })            -> { orderId }
//   verifySignature({ orderId, paymentId, signature }) -> true / false
//   refund({ paymentId, amount })               -> { refundId }
//
// To switch to Razorpay later, add a razorpay.js here with these three
// functions (using the razorpay npm package) and set PAYMENT_PROVIDER=razorpay.
const providers = {
  mock: require("./mock"),
};

const name = process.env.PAYMENT_PROVIDER || "mock";
if (!providers[name]) {
  throw new Error(`Unknown PAYMENT_PROVIDER "${name}". Available: ${Object.keys(providers).join(", ")}`);
}

module.exports = { name, ...providers[name] };

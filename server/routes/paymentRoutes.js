const router = require("express").Router();
const { mockGateway } = require("../controllers/paymentController");
const { protect } = require("../middleware/authMiddleware");

// The demo gateway (only works when PAYMENT_PROVIDER is "mock")
router.post("/mock/:orderId", protect, mockGateway);

module.exports = router;

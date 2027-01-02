const router = require("express").Router();
const {
  createBooking, getMyBookings, getBooking, confirmBooking, releaseBooking, cancelBooking, checkIn,
} = require("../controllers/bookingController");
const { startPayment, verifyPayment, paymentFailed } = require("../controllers/paymentController");
const { protect, organizerOnly, verifiedOnly } = require("../middleware/authMiddleware");

router.post("/", protect, verifiedOnly, createBooking);          // start checkout (holds seats)
router.get("/my", protect, getMyBookings);
router.post("/check-in", protect, organizerOnly, checkIn);       // scan a ticket at the door
router.get("/:id", protect, getBooking);
router.post("/:id/pay", protect, startPayment);                  // attendee details -> payment order
router.post("/:id/pay/verify", protect, verifyPayment);          // gateway says paid -> confirm
router.post("/:id/pay/failed", protect, paymentFailed);          // payment didn't go through
router.post("/:id/confirm", protect, confirmBooking);            // free bookings only
router.patch("/:id/release", protect, releaseBooking);           // give up a hold
router.patch("/:id/cancel", protect, cancelBooking);             // cancel (+ refund if paid)

module.exports = router;

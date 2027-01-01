const router = require("express").Router();
const {
  createBooking, getMyBookings, getBooking, confirmBooking, releaseBooking, cancelBooking, checkIn,
} = require("../controllers/bookingController");
const { protect, organizerOnly } = require("../middleware/authMiddleware");

router.post("/", protect, createBooking);                        // start checkout (holds seats)
router.get("/my", protect, getMyBookings);
router.post("/check-in", protect, organizerOnly, checkIn);       // scan a ticket at the door
router.get("/:id", protect, getBooking);
router.post("/:id/confirm", protect, confirmBooking);            // finish checkout
router.patch("/:id/release", protect, releaseBooking);           // give up a hold
router.patch("/:id/cancel", protect, cancelBooking);

module.exports = router;

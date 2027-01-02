const router = require("express").Router();
const {
  createEvent, getEvents, getEventById, getMyEvents,
  updateEvent, setSales, cancelEvent, getEventStats, getAttendees, getAttendeesCsv,
} = require("../controllers/eventController");
const { protect, organizerOnly } = require("../middleware/authMiddleware");

router.get("/", getEvents);
router.get("/organizer/mine", protect, organizerOnly, getMyEvents); // must be above /:id
router.get("/:id", getEventById);
router.post("/", protect, organizerOnly, createEvent);

// Organizer tools for one of your own events
router.patch("/:id", protect, organizerOnly, updateEvent);
router.patch("/:id/sales", protect, organizerOnly, setSales);
router.post("/:id/cancel", protect, organizerOnly, cancelEvent);
router.get("/:id/stats", protect, organizerOnly, getEventStats);
router.get("/:id/attendees", protect, organizerOnly, getAttendees);
router.get("/:id/attendees.csv", protect, organizerOnly, getAttendeesCsv);

module.exports = router;

const router = require("express").Router();
const {
  createEvent, getEvents, getEventById, getMyEvents,
} = require("../controllers/eventController");
const { protect, organizerOnly } = require("../middleware/authMiddleware");

router.get("/", getEvents);
router.get("/organizer/mine", protect, organizerOnly, getMyEvents); // must be above /:id
router.get("/:id", getEventById);
router.post("/", protect, organizerOnly, createEvent);

module.exports = router;

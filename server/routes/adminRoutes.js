const router = require("express").Router();
const { listRequests, reviewRequest } = require("../controllers/adminController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

router.use(protect, adminOnly);
router.get("/organizer-requests", listRequests);
router.patch("/organizer-requests/:userId", reviewRequest);

module.exports = router;

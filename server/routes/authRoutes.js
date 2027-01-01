const router = require("express").Router();
const { register, login, me, requestOrganizer } = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");

router.post("/register", register);
router.post("/login", login);
router.get("/me", protect, me);
router.post("/organizer-request", protect, requestOrganizer);

module.exports = router;

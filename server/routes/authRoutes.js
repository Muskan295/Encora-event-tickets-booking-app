const router = require("express").Router();
const {
  register, login, me, requestOrganizer,
  verifyEmail, resendVerification, forgotPassword, resetPassword,
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");

router.post("/register", register);
router.post("/login", login);
router.get("/me", protect, me);
router.post("/organizer-request", protect, requestOrganizer);

// Links sent by email
router.post("/verify-email", verifyEmail);
router.post("/resend-verification", protect, resendVerification);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

module.exports = router;

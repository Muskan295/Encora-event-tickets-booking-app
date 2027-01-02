const router = require("express").Router();
const {
  register, login, me, updateMe, requestOrganizer,
  verifyEmail, resendVerification, forgotPassword, resetPassword,
  changePassword, logoutAll,
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const limit = require("../middleware/rateLimits");

router.post("/register", limit.register, register);
router.post("/login", limit.login, login);
router.get("/me", protect, me);
router.patch("/me", protect, updateMe);
router.post("/organizer-request", protect, requestOrganizer);

// Links sent by email
router.post("/verify-email", limit.links, verifyEmail);
router.post("/resend-verification", protect, limit.account, resendVerification);
router.post("/forgot-password", limit.forgotByIp, limit.forgotByEmail, forgotPassword);
router.post("/reset-password", limit.links, resetPassword);

// Account page
router.post("/change-password", protect, limit.account, changePassword);
router.post("/logout-all", protect, logoutAll);

module.exports = router;

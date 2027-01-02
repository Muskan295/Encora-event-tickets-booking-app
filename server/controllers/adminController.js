const mongoose = require("mongoose");
const User = require("../models/User");
const notify = require("../mail/notify");

// GET /api/admin/organizer-requests?status=pending|approved|rejected
exports.listRequests = async (req, res) => {
  try {
    const allowed = ["pending", "approved", "rejected"];
    const status = allowed.includes(req.query.status) ? req.query.status : "pending";
    const users = await User.find({ "organizerRequest.status": status })
      .select("name email role organizerRequest createdAt")
      .sort({ "organizerRequest.requestedAt": status === "pending" ? 1 : -1 })
      .limit(200);
    res.json(users);
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// PATCH /api/admin/organizer-requests/:userId   body: { action: "approve" | "reject", note }
exports.reviewRequest = async (req, res) => {
  try {
    const { action } = req.body;
    const note = typeof req.body.note === "string" ? req.body.note.trim().slice(0, 500) : "";
    if (!["approve", "reject"].includes(action)) {
      return res.status(400).json({ msg: 'action must be "approve" or "reject"' });
    }
    if (!mongoose.Types.ObjectId.isValid(req.params.userId)) {
      return res.status(404).json({ msg: "Application not found" });
    }

    // ATOMIC: only a still-pending application can be reviewed (no double approvals)
    const update = {
      "organizerRequest.status": action === "approve" ? "approved" : "rejected",
      "organizerRequest.reviewedAt": new Date(),
      "organizerRequest.reviewNote": note,
    };
    if (action === "approve") update.role = "organizer";

    const user = await User.findOneAndUpdate(
      { _id: req.params.userId, "organizerRequest.status": "pending", role: "user" },
      { $set: update },
      { returnDocument: "after" }
    ).select("name email role organizerRequest");

    if (!user) return res.status(404).json({ msg: "No pending application for this user" });
    notify.organizerDecision(user, action === "approve");
    res.json(user);
  } catch (err) {
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};

// routes/history.js
import express from "express";
import auth from "../middleware/auth.js";
import Message from "../models/Message.js";

const router = express.Router();

// GET /api/history -> user's messages
router.get("/", auth, async (req, res) => {
  try {
    const msgs = await Message.find({ user: req.userId }).sort({ createdAt: 1 }).limit(200);
    res.json({ messages: msgs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

export default router;

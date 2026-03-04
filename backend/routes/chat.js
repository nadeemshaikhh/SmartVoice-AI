import express from "express";
import { callAI } from "../services/ai.js";
import Message from "../models/Message.js";

const router = express.Router();

// POST /api/chat - Send message to AI
router.post("/", async (req, res) => {
  try {
    const { message, userId } = req.body;

    // Input validation
    if (!message || !userId) {
      return res.status(400).json({ 
        success: false, 
        error: "Message and userId are required",
        code: "MISSING_FIELDS"
      });
    }

    if (typeof message !== "string" || message.trim().length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: "Message must be a non-empty string",
        code: "INVALID_MESSAGE"
      });
    }

    if (message.length > 1000) {
      return res.status(400).json({ 
        success: false, 
        error: "Message too long (max 1000 characters)",
        code: "MESSAGE_TOO_LONG"
      });
    }

    console.log(`Processing message from user ${userId}: ${message}`);

    // Get AI response
    const aiResponse = await callAI(message, userId);

    // Save conversation to database
    const userMessage = new Message({
      userId,
      role: "user",
      content: message.trim()
    });

    const assistantMessage = new Message({
      userId,
      role: "assistant",
      content: aiResponse
    });

    // Save both messages
    await Promise.all([
      userMessage.save(),
      assistantMessage.save()
    ]);

    // Success response
    res.json({
      success: true,
      response: aiResponse,
      messageId: assistantMessage._id,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error("Chat endpoint error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Internal server error",
      code: "SERVER_ERROR"
    });
  }
});

// GET /api/chat/history/:userId - Get chat history
router.get("/history/:userId", async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    // Input validation
    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        error: "UserId is required",
        code: "MISSING_USER_ID"
      });
    }

    // Get messages with pagination
    const messages = await Message.find({ userId })
      .sort({ timestamp: -1 }) // Newest first
      .skip(parseInt(offset))
      .limit(parseInt(limit))
      .select("-__v") // Exclude version key
      .lean(); // Return plain objects

    // Format response
    const formattedMessages = messages.map(msg => ({
      id: msg._id,
      role: msg.role,
      content: msg.content,
      timestamp: msg.timestamp || msg.createdAt
    })).reverse(); // Reverse to show oldest first

    // Get total count for pagination info
    const totalCount = await Message.countDocuments({ userId });

    res.json({
      success: true,
      messages: formattedMessages,
      pagination: {
        total: totalCount,
        limit: parseInt(limit),
        offset: parseInt(offset),
        hasMore: totalCount > parseInt(offset) + parseInt(limit)
      }
    });

  } catch (error) {
    console.error("History endpoint error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Internal server error",
      code: "SERVER_ERROR"
    });
  }
});

// DELETE /api/chat/history/:userId - Clear chat history
router.delete("/history/:userId", async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        error: "UserId is required",
        code: "MISSING_USER_ID"
      });
    }

    const result = await Message.deleteMany({ userId });

    res.json({
      success: true,
      message: `Deleted ${result.deletedCount} messages`,
      deletedCount: result.deletedCount
    });

  } catch (error) {
    console.error("Clear history error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Internal server error",
      code: "SERVER_ERROR"
    });
  }
});

export default router;
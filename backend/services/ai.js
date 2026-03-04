import axios from "axios";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import Message from "../models/Message.js";

// Setup __dirname (for ES modules)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const GEMINI_API_KEY = process.env.PALM_API_KEY;

if (!GEMINI_API_KEY) {
  console.error("❌ GEMINI API KEY is missing in .env");
}

// Gemini API URL
const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent";

export async function callAI(message, userId) {
  try {
    if (!GEMINI_API_KEY) {
      return "⚠️ AI service not configured properly.";
    }

    // Get last 5 messages for context
    const history = await Message.find({ userId })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    const conversation = history
      .reverse()
      .map((msg) => `${msg.role === "user" ? "User" : "IGNIS"}: ${msg.content}`)
      .join("\n");

    const isCodeRequest = /code|function|class|script|program/i.test(message);

    const prompt = isCodeRequest
      ? `You are IGNIS AI. Write ONLY code. No explanation.\n\nUser: ${message}`
      : `You are IGNIS, a futuristic AI assistant. Respond clearly and concisely.

Conversation so far:
${conversation}

User: ${message}
IGNIS:`;

    const response = await axios.post(
      GEMINI_API_URL,
      {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 512
        }
      },
      {
        headers: {
          "Content-Type": "application/json",
          "X-goog-api-key": GEMINI_API_KEY
        }
      }
    );

    const aiResponse =
      response.data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text)
        .join(" ")
        .trim();

    return aiResponse || "🤔 I couldn’t generate a response.";
  } catch (err) {
    console.error("❌ AI Error:", err.response?.data || err.message);
    return "⚠️ Sorry, AI is temporarily unavailable.";
  }
}
import axios from "axios";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

// Setup __dirname in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from project root
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const apiKey = process.env.PALM_API_KEY;

if (!apiKey) {
  console.error("❌ PALM_API_KEY is missing in .env");
  process.exit(1);
}

// const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

async function testGemini() {
  try {
    const response = await axios.post(url, {
      contents: [
        {
          parts: [
            { text: "Hello Gemini, can you write me a short joke?" }
          ]
        }
      ]
    });

    console.log("✅ Gemini Response:\n", response.data.candidates[0].content.parts[0].text);
  } catch (err) {
    console.error("❌ API Error:", err.response?.data || err.message);
  }
}

testGemini();

const axios = require('axios');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_API_URL =
  process.env.GEMINI_API_URL ||
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';

async function callGeminiWithContext({ prompt, context }) {
  const fullPrompt = `${context.join("\n\n")}\n\nUser: ${prompt}`;

  const body = {
    contents: [
      {
        role: "user",
        parts: [{ text: fullPrompt }]
      }
    ]
  };

  try {
    const res = await axios.post(
      `${GEMINI_API_URL}?key=${GEMINI_API_KEY}`,   // 👈 FIXED here
      body,
      { headers: { "Content-Type": "application/json" } }
    );

    const candidates = res.data?.candidates || [];
    if (candidates.length > 0) {
      return { text: candidates[0].content.parts[0].text };
    }
    return { text: "No response from Gemini" };
  } catch (err) {
    console.error("Gemini API error:", err.response?.data || err.message);
    return { text: "Error calling Gemini API" };
  }
}

module.exports = { callGeminiWithContext };

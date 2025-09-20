require('dotenv').config();
const axios = require('axios');

async function testGemini() {
  const GEMINI_API_KEY = 'AIzaSyAtA78a401zXHzSCdhChzgSyv8PePuZjJU';
  const GEMINI_API_URL =
    process.env.GEMINI_API_URL ||
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';

  if (!GEMINI_API_KEY) {
    console.error("❌ GEMINI_API_KEY not set in .env");
    process.exit(1);
  }

  const body = {
    contents: [
      {
        role: "user",
        parts: [{ text: "Say hello from Gemini!" }]
      }
    ]
  };

  try {
    const res = await axios.post(
      `${GEMINI_API_URL}?key=${GEMINI_API_KEY}`,
      body,
      { headers: { "Content-Type": "application/json" } }
    );

    console.log("✅ Gemini Response:");
    console.log(JSON.stringify(res.data, null, 2));
  } catch (err) {
    console.error("❌ Gemini API Error:");
    console.error(err.response?.data || err.message);
  }
}

testGemini();

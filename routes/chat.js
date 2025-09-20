const express = require('express');
const axios = require('axios');
const router = express.Router();
const { getRedis } = require('../services/redisClient');
const { searchByEmbedding } = require('../services/faissClient');  // updated
const { callGeminiWithContext } = require('../services/geminiClient');

const EMBEDDING_SERVICE_URL = process.env.EMBEDDING_SERVICE_URL || 'http://localhost:8000/embeddings';

// ... rest stays the same ...


// REST endpoint for a quick query (non-stream)
router.post('/query', async (req, res) => {
  try {
    const { sessionId, message } = req.body;
    const result = await processMessage({ sessionId, message });
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

async function processMessage({ sessionId, message }) {
  // 1. Get embedding from embedding service
  const embResp = await axios.post(EMBEDDING_SERVICE_URL, { texts: [message] });
  const vector = embResp.data.embeddings[0];

  // 2. Search qdrant top-k
  const hits = await searchByEmbedding(vector, 4);
  const contexts = hits.map(h => {
    const payload = h.payload || {};
    const text = payload.text || payload.content || '';
    const source = payload.source || payload.title || 'unknown';
    return `Source: ${source}\n${text}`;
  });

  // 3. Call LLM
  const llmResp = await callGeminiWithContext({ prompt: message, context: contexts });
  // expected llmResp.text or similar
  const answer = llmResp?.text || JSON.stringify(llmResp);

  // 4. Store in Redis session history
  const redis = getRedis();
  const key = `session:${sessionId}`;
  const raw = await redis.get(key);
  const history = raw ? JSON.parse(raw) : [];
  const newItem = {
    id: Date.now(),
    user: message,
    bot: answer,
    contexts: contexts,
    ts: new Date().toISOString()
  };
  history.push(newItem);
  await redis.setex(key, 60 * 60 * 24, JSON.stringify(history));
  return newItem;
}

// For sockets: handler streams chunks back
async function handleSocketMessage({ sessionId, message, io }) {
  // emit ack
  io.to(sessionId).emit('bot_typing', {});

  // get embedding
  const embResp = await axios.post(EMBEDDING_SERVICE_URL, { texts: [message] });
  const vector = embResp.data.embeddings[0];

  // search Qdrant
  const hits = await searchByEmbedding(vector, 4);
  const contexts = hits.map(h => h.payload?.text || '');

  // Call Gemini streaming-like (we emulate chunking by polling)
  // Real implementation should use genuine streaming if API provides it.
  const llmResp = await callGeminiWithContext({ prompt: message, context: contexts });
  const answer = llmResp?.text || JSON.stringify(llmResp);

  // stream answer by splitting into chunks
  const CHUNK_SIZE = 120;
  for (let i = 0; i < answer.length; i += CHUNK_SIZE) {
    const chunk = answer.slice(i, i + CHUNK_SIZE);
    io.to(sessionId).emit('bot_chunk', { chunk });
    // small delay to simulate typing
    await new Promise(r => setTimeout(r, 90));
  }
  io.to(sessionId).emit('bot_done', { full: answer });

  // Save transcript in Redis
  const redis = getRedis();
  const key = `session:${sessionId}`;
  const raw = await redis.get(key);
  const history = raw ? JSON.parse(raw) : [];
  const newItem = {
    id: Date.now(),
    user: message,
    bot: answer,
    contexts,
    ts: new Date().toISOString()
  };
  history.push(newItem);
  await redis.setex(key, 60 * 60 * 24, JSON.stringify(history));
}

module.exports = router;
module.exports.handleSocketMessage = handleSocketMessage;

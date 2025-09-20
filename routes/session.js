const express = require('express');
const router = express.Router();
const { getRedis } = require('../services/redisClient');
const { v4: uuidv4 } = require('uuid');

router.post('/new', async (req, res) => {
  const sessionId = uuidv4();
  const redis = getRedis();
  // store empty history with TTL, e.g., 24 hours
  await redis.setex(`session:${sessionId}`, 60 * 60 * 24, JSON.stringify([]));
  res.json({ sessionId });
});

router.get('/:sessionId/history', async (req, res) => {
  const { sessionId } = req.params;
  const redis = getRedis();
  const raw = await redis.get(`session:${sessionId}`);
  const history = raw ? JSON.parse(raw) : [];
  res.json({ history });
});

router.post('/:sessionId/clear', async (req, res) => {
  const { sessionId } = req.params;
  const redis = getRedis();
  await redis.del(`session:${sessionId}`);
  // recreate empty
  await redis.setex(`session:${sessionId}`, 60 * 60 * 24, JSON.stringify([]));
  res.json({ ok: true });
});

module.exports = router;

const Redis = require('ioredis');
let redis;

async function initRedis() {
  const url = process.env.REDIS_URL || 'redis://localhost:6379';
  redis = new Redis(url);
  redis.on('connect', () => console.log('Redis connected'));
  redis.on('error', (e) => console.error('Redis error', e));
}

function getRedis() {
  if (!redis) throw new Error('Redis not inited');
  return redis;
}

module.exports = { initRedis, getRedis };

const config = require('../config/env');
const { redisClient } = require('../config/redis');

const entries = new Map();

async function get(key) {
  if (redisClient) {
    const value = await redisClient.get(key);
    return value === null ? undefined : JSON.parse(value);
  }

  const entry = entries.get(key);
  if (!entry) {
    return undefined;
  }

  if (entry.expiresAt <= Date.now()) {
    entries.delete(key);
    return undefined;
  }

  return entry.value;
}

async function set(key, value, ttlSeconds = config.cacheTtlSeconds) {
  if (redisClient) {
    await redisClient.set(key, JSON.stringify(value), { EX: ttlSeconds });
    return;
  }

  entries.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000
  });
}

async function deleteKey(key) {
  if (redisClient) {
    await redisClient.del(key);
    return;
  }

  entries.delete(key);
}

async function deletePrefix(prefix) {
  if (redisClient) {
    for await (const key of redisClient.scanIterator({ MATCH: `${prefix}*`, COUNT: 100 })) {
      await redisClient.del(key);
    }
    return;
  }

  for (const key of entries.keys()) {
    if (key.startsWith(prefix)) {
      entries.delete(key);
    }
  }
}

module.exports = { get, set, delete: deleteKey, deletePrefix };

const { createClient } = require('redis');
const config = require('./env');

const redisClient = config.redisUrl ? createClient({ url: config.redisUrl }) : null;
let connectionPromise;

if (redisClient) {
  redisClient.on('error', error => {
    console.error('Redis connection error:', error.name || 'RedisError');
  });
}

async function connectRedis() {
  if (!redisClient || redisClient.isReady) {
    return redisClient;
  }

  if (!connectionPromise) {
    connectionPromise = redisClient.connect().then(() => redisClient).catch(error => {
      connectionPromise = undefined;
      throw error;
    });
  }

  return connectionPromise;
}

module.exports = { connectRedis, redisClient };

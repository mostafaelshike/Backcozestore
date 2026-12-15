const { rateLimit } = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const { redisClient } = require('../config/redis');

function createRateLimiter({ windowMs, limit, prefix, message }) {
  const options = {
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message },
    handler(req, res, next, options) {
      res.status(options.statusCode).json(options.message);
    }
  };

  if (redisClient) {
    options.store = new RedisStore({
      prefix,
      sendCommand: (...args) => redisClient.sendCommand(args)
    });
  }

  return rateLimit(options);
}

const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  prefix: 'rate:api:',
  message: 'Too many requests. Please try again later.'
});

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  prefix: 'rate:auth:',
  message: 'Too many authentication attempts. Please try again later.'
});

const sensitiveLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  prefix: 'rate:sensitive:',
  message: 'Too many changes were submitted. Please try again later.'
});

module.exports = { apiLimiter, authLimiter, sensitiveLimiter };

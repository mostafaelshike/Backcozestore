const crypto = require('node:crypto');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const config = require('./config/env');
const { connectDatabase } = require('./config/database');
const { connectRedis, redisClient } = require('./config/redis');
const { apiLimiter } = require('./middleware/rate-limit');
const { errorHandler, notFound } = require('./middleware/error-handler');
const AppError = require('./utils/AppError');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
  req.id = crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
});

app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || config.corsOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new AppError(403, 'Origin is not allowed.'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
  maxAge: 600
}));
app.use(express.json({ limit: '1mb', strict: true }));
app.use(express.urlencoded({ extended: false, limit: '1mb', parameterLimit: 100 }));

app.get('/', (req, res) => {
  res.json({ success: true, message: 'Backend is live.' });
});

app.get('/health/live', (req, res) => {
  res.status(200).json({ status: 'live' });
});

app.get('/health/ready', (req, res) => {
  const databaseReady = require('mongoose').connection.readyState === 1;
  const redisReady = !redisClient || redisClient.isReady;
  const ready = databaseReady && redisReady;
  res.status(ready ? 200 : 503).json({
    status: ready ? 'ready' : 'not-ready',
    dependencies: { database: databaseReady, cacheAndRateLimit: redisReady }
  });
});

app.use('/api', async (req, res, next) => {
  try {
    await connectDatabase();
    await connectRedis();
    next();
  } catch (error) {
    console.error('API dependency connection failed:', error.name, error.code || 'dependency-error');
    next(new AppError(503, 'A required service is temporarily unavailable.'));
  }
});
app.use('/api', apiLimiter);

app.use('/api/products', require('./routers/product'));
app.use('/api/users', require('./routers/user'));
app.use('/api/orders', require('./routers/order'));

app.use(notFound);
app.use(errorHandler);

async function startServer() {
  await connectDatabase();
  await connectRedis();

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`Backend listening on port ${config.port}.`);
  });
  server.requestTimeout = 30000;
  server.headersTimeout = 10000;
  server.keepAliveTimeout = 5000;

  const shutdown = async signal => {
    console.log(`Received ${signal}; shutting down.`);
    server.close(async error => {
      if (error) {
        console.error('HTTP server shutdown failed:', error.name);
        process.exitCode = 1;
      }
      await require('mongoose').connection.close();
      if (redisClient?.isOpen) {
        await redisClient.quit();
      }
    });
  };

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
  return server;
}

if (require.main === module) {
  startServer().catch(error => {
    console.error('Backend startup failed:', error.name, error.code || 'startup-error');
    process.exitCode = 1;
  });
}

module.exports = app;
module.exports.startServer = startServer;

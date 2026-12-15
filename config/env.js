require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';
const jwtSecret = process.env.JWT_SECRET;
const mongoUri = process.env.MONGO_URI;
const redisUrl = process.env.REDIS_URL;
const configuredCorsOrigins = process.env.CORS_ORIGINS;
const corsOrigins = (configuredCorsOrigins || 'http://localhost:4200,http://localhost:4201,http://localhost:55086')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

if (!mongoUri) {
  throw new Error('MONGO_URI must be configured.');
}

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters.');
}

if (isProduction && !redisUrl) {
  throw new Error('REDIS_URL is required in production for shared caching and rate limiting.');
}

if (isProduction && (!configuredCorsOrigins || corsOrigins.length === 0)) {
  throw new Error('CORS_ORIGINS must contain at least one production frontend origin.');
}

for (const origin of corsOrigins) {
  let parsedOrigin;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    throw new Error('CORS_ORIGINS must contain valid HTTP or HTTPS origins.');
  }
  if (
    !['http:', 'https:'].includes(parsedOrigin.protocol) ||
    parsedOrigin.origin !== origin ||
    origin === '*'
  ) {
    throw new Error('CORS_ORIGINS must contain valid HTTP or HTTPS origins without paths or wildcards.');
  }
}

module.exports = Object.freeze({
  isProduction,
  port: Number(process.env.PORT) || 8080,
  mongoUri,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8d',
  redisUrl,
  corsOrigins,
  cacheTtlSeconds: Math.max(1, Number(process.env.CACHE_TTL_SECONDS) || 60),
  uploadDirectory: process.env.UPLOAD_TEMP_DIR || undefined,
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET
  }
});

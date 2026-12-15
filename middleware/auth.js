const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const config = require('../config/env');
const AppError = require('../utils/AppError');

function verifyToken(req, res, next) {
  const authorization = req.get('authorization');
  const match = typeof authorization === 'string'
    ? authorization.match(/^Bearer\s+([^\s]+)$/i)
    : null;

  if (!match) {
    return next(new AppError(401, 'Authentication is required.'));
  }

  try {
    const payload = jwt.verify(match[1], config.jwtSecret, { algorithms: ['HS256'] });
    const userId = payload.sub || payload.id;

    if (!userId || !mongoose.isValidObjectId(userId)) {
      throw new AppError(401, 'Invalid or expired token.');
    }

    req.user = { id: String(userId), role: payload.role };
    next();
  } catch (error) {
    if (error instanceof AppError) {
      return next(error);
    }
    return next(new AppError(401, 'Invalid or expired token.'));
  }
}

function verifyAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return next(new AppError(403, 'Administrator access is required.'));
  }
  next();
}

module.exports = { verifyToken, verifyAdmin };

const mongoose = require('mongoose');
const IdempotencyRecord = require('../models/IdempotencyRecord');
const AppError = require('../utils/AppError');

async function runIdempotent({ userId, key, action, operation }) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const session = await mongoose.startSession();
    let result;

    try {
      await session.withTransaction(async () => {
        if (key) {
          const existing = await IdempotencyRecord.findOne({
            user: userId,
            key
          }).session(session).lean();

          if (existing) {
            if (existing.action !== action) {
              throw new AppError(409, 'Idempotency key was already used for a different operation.');
            }
            result = existing.response;
            return;
          }
        }

        result = await operation(session);

        if (key) {
          await IdempotencyRecord.create([{
            user: userId,
            key,
            action,
            response: result
          }], { session });
        }
      }, {
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
        readPreference: 'primary'
      });

      return result;
    } catch (error) {
      if (error.code === 11000) {
        if (key) {
          const existing = await IdempotencyRecord.findOne({ user: userId, key }).lean();
          if (existing?.action === action) {
            return existing.response;
          }
          if (existing) {
            throw new AppError(409, 'Idempotency key was already used for a different operation.');
          }
        }

        if (attempt === 0) {
          continue;
        }
      }

      throw error;
    } finally {
      await session.endSession();
    }
  }

  throw new AppError(409, 'The operation conflicted with another request. Please retry.');
}

function readIdempotencyKey(req) {
  const key = req.get('Idempotency-Key');
  if (!key) {
    return null;
  }
  if (key.length < 8 || key.length > 128 || !/^[A-Za-z0-9._:-]+$/.test(key)) {
    throw new AppError(400, 'Idempotency-Key must be 8-128 safe characters.');
  }
  return key;
}

module.exports = { runIdempotent, readIdempotencyKey };

const mongoose = require('mongoose');
const AppError = require('./AppError');

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

function parsePagination(query = {}) {
  const rawLimit = query.limit === undefined ? DEFAULT_LIMIT : Number(query.limit);
  if (!Number.isInteger(rawLimit) || rawLimit < 1) {
    throw new AppError(400, 'limit must be a positive integer.');
  }

  if (query.cursor && !mongoose.isValidObjectId(query.cursor)) {
    throw new AppError(400, 'cursor must be a valid identifier.');
  }

  return {
    limit: Math.min(rawLimit, MAX_LIMIT),
    cursor: query.cursor || null
  };
}

function pageResult(documents, limit) {
  const hasMore = documents.length > limit;
  const data = hasMore ? documents.slice(0, limit) : documents;

  return {
    data,
    pagination: {
      limit,
      hasMore,
      nextCursor: hasMore ? String(data[data.length - 1]._id) : null
    }
  };
}

module.exports = { DEFAULT_LIMIT, MAX_LIMIT, parsePagination, pageResult };

const mongoose = require('mongoose');

const idempotencyRecordSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  key: {
    type: String,
    required: true,
    maxlength: 128
  },
  action: {
    type: String,
    required: true,
    maxlength: 160
  },
  response: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 60 * 60 * 24
  }
}, { versionKey: false });

idempotencyRecordSchema.index(
  { user: 1, key: 1 },
  { unique: true, name: 'unique_user_idempotency_key' }
);

module.exports = mongoose.model('IdempotencyRecord', idempotencyRecordSchema);

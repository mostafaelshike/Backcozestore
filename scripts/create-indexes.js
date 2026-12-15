require('../config/env');
const mongoose = require('mongoose');
const { connectDatabase } = require('../config/database');
const Product = require('../models/Product');
const User = require('../models/User');
const Order = require('../models/Order');
const IdempotencyRecord = require('../models/IdempotencyRecord');

async function assertUniquePendingCartIndexCanBeCreated() {
  const duplicates = await Order.aggregate([
    { $match: { status: 'pending' } },
    { $group: { _id: '$user', count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $limit: 5 }
  ]);

  if (duplicates.length > 0) {
    throw new Error(
      'Multiple pending carts exist for one or more users. Resolve them before creating indexes.'
    );
  }
}

async function assertUniqueUserEmailIndexCanBeCreated() {
  const duplicates = await User.aggregate([
    { $group: { _id: { $toLower: '$email' }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $limit: 5 }
  ]);

  if (duplicates.length > 0) {
    throw new Error(
      'Duplicate user emails exist after normalization. Resolve them before creating indexes.'
    );
  }
}

async function createIndexes() {
  try {
    await connectDatabase();
    await assertUniquePendingCartIndexCanBeCreated();
    await assertUniqueUserEmailIndexCanBeCreated();

    for (const model of [Product, User, Order, IdempotencyRecord]) {
      await model.createIndexes();
      console.log(`Indexes ensured for ${model.modelName}.`);
    }
  } finally {
    await mongoose.connection.close();
  }
}

createIndexes().catch(error => {
  console.error('Index setup failed:', error.name, error.code || 'index-error');
  process.exitCode = 1;
});

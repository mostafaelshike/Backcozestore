const mongoose = require('mongoose');
const config = require('./env');

mongoose.set('strictQuery', true);
mongoose.set('autoIndex', !config.isProduction);

let connectionPromise;

async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(config.mongoUri, {
      maxPoolSize: Number(process.env.MONGO_MAX_POOL_SIZE) || 10,
      minPoolSize: Number(process.env.MONGO_MIN_POOL_SIZE) || 0,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000
    }).then(() => mongoose.connection).catch(error => {
      connectionPromise = undefined;
      throw error;
    });
  }

  return connectionPromise;
}

module.exports = { connectDatabase };

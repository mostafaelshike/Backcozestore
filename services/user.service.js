const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const { parsePagination, pageResult } = require('../utils/pagination');

function createToken(user) {
  return jwt.sign(
    { id: String(user._id), role: user.role },
    config.jwtSecret,
    {
      subject: String(user._id),
      expiresIn: config.jwtExpiresIn,
      algorithm: 'HS256'
    }
  );
}

function safeUser(user) {
  return {
    id: String(user._id),
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role
  };
}

async function register(data) {
  const user = await User.create({
    firstName: data.firstName,
    lastName: data.lastName,
    email: data.email,
    password: data.password
  });

  return {
    success: true,
    message: 'Registration successful.',
    token: createToken(user),
    user: safeUser(user)
  };
}

async function login(data) {
  const user = await User.findOne({ email: data.email }).select('+password');
  if (!user || !(await user.comparePassword(data.password))) {
    throw new AppError(401, 'Invalid email or password.');
  }

  return {
    success: true,
    message: 'Login successful.',
    token: createToken(user),
    user: safeUser(user)
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function listUsers(query) {
  const { limit, cursor } = parsePagination(query);
  const filter = {};
  if (query.search) {
    const expression = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { firstName: expression },
      { lastName: expression },
      { email: expression }
    ];
  }
  if (cursor) {
    filter._id = { $lt: cursor };
  }

  const users = await User.find(filter)
    .select('firstName lastName email role createdAt updatedAt')
    .sort({ _id: -1 })
    .limit(limit + 1)
    .lean();
  const result = pageResult(users, limit);
  return { success: true, users: result.data, pagination: result.pagination };
}

module.exports = { register, login, listUsers };

const userService = require('../services/user.service');

async function register(req, res) {
  const result = await userService.register(req.validated.body);
  res.status(201).json(result);
}

async function login(req, res) {
  const result = await userService.login(req.validated.body);
  res.json(result);
}

async function listUsers(req, res) {
  const result = await userService.listUsers(req.validated.query);
  res.json(result);
}

module.exports = { register, login, listUsers };

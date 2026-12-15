const express = require('express');
const userController = require('../controllers/user.controller');
const { verifyToken, verifyAdmin } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rate-limit');
const validate = require('../middleware/validate');
const {
  registerSchema,
  loginSchema,
  userQuerySchema
} = require('../validators/user.validation');

const router = express.Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), userController.register);
router.post('/login', authLimiter, validate({ body: loginSchema }), userController.login);
router.get(
  '/',
  verifyToken,
  verifyAdmin,
  validate({ query: userQuerySchema }),
  userController.listUsers
);

module.exports = router;

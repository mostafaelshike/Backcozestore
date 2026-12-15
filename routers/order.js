const express = require('express');
const orderController = require('../controllers/order.controller');
const { verifyToken, verifyAdmin } = require('../middleware/auth');
const { sensitiveLimiter } = require('../middleware/rate-limit');
const validate = require('../middleware/validate');
const {
  addCartSchema,
  addCartItemsSchema,
  updateCartSchema,
  confirmOrderSchema,
  updateOrderProductSchema,
  adminOrderSchema,
  orderQuerySchema,
  orderIdParamsSchema,
  productIdParamsSchema,
  orderProductParamsSchema
} = require('../validators/order.validation');

const router = express.Router();

router.get('/my/current', verifyToken, orderController.getCurrentCart);
router.get(
  '/my',
  verifyToken,
  validate({ query: orderQuerySchema }),
  orderController.getUserOrders
);
router.post(
  '/',
  verifyToken,
  sensitiveLimiter,
  validate({ body: addCartItemsSchema }),
  orderController.addItemsToCart
);
router.post(
  '/add-to-cart',
  verifyToken,
  sensitiveLimiter,
  validate({ body: addCartSchema }),
  orderController.addItemToCart
);
router.put(
  '/update-cart',
  verifyToken,
  sensitiveLimiter,
  validate({ body: updateCartSchema }),
  orderController.updateCart
);
router.delete(
  '/remove-from-cart/:productId',
  verifyToken,
  sensitiveLimiter,
  validate({ params: productIdParamsSchema }),
  orderController.removeCartItem
);
router.put(
  '/:orderId/product/:productId',
  verifyToken,
  sensitiveLimiter,
  validate({ params: orderProductParamsSchema, body: updateOrderProductSchema }),
  orderController.updateCartItemQuantity
);
router.put(
  '/:orderId/confirm',
  verifyToken,
  sensitiveLimiter,
  validate({ params: orderIdParamsSchema, body: confirmOrderSchema }),
  orderController.confirmOrder
);
router.get(
  '/',
  verifyToken,
  verifyAdmin,
  validate({ query: orderQuerySchema }),
  orderController.getAdminOrders
);
router.get(
  '/:orderId/admin',
  verifyToken,
  verifyAdmin,
  validate({ params: orderIdParamsSchema }),
  orderController.getAdminOrder
);
router.put(
  '/:orderId/admin',
  verifyToken,
  verifyAdmin,
  sensitiveLimiter,
  validate({ params: orderIdParamsSchema, body: adminOrderSchema }),
  orderController.updateAdminOrder
);

module.exports = router;

const orderService = require('../services/order.service');
const { readIdempotencyKey } = require('../services/idempotency.service');

async function addItemsToCart(req, res) {
  const { products } = req.validated.body;
  const result = await orderService.saveCart(
    req.user.id,
    products,
    'orders:replace-cart',
    readIdempotencyKey(req)
  );
  res.status(201).json(result);
}

async function addItemToCart(req, res) {
  const result = await orderService.addToCart(
    req.user.id,
    req.validated.body,
    readIdempotencyKey(req)
  );
  res.status(201).json(result);
}

async function updateCart(req, res) {
  const result = await orderService.saveCart(
    req.user.id,
    req.validated.body.items,
    'orders:update-cart',
    readIdempotencyKey(req)
  );
  res.json(result);
}

async function removeCartItem(req, res) {
  const result = await orderService.removeFromCart(
    req.user.id,
    req.validated.params.productId
  );
  res.json(result);
}

async function updateCartItemQuantity(req, res) {
  const result = await orderService.updateCartProductQuantity(
    req.user.id,
    req.validated.params.orderId,
    req.validated.params.productId,
    req.validated.body.quantity
  );
  res.json(result);
}

async function confirmOrder(req, res) {
  const result = await orderService.confirmOrder(
    req.user.id,
    req.validated.params.orderId,
    req.validated.body,
    readIdempotencyKey(req)
  );
  res.json(result);
}

async function getCurrentCart(req, res) {
  const cart = await orderService.getCurrentCart(req.user.id);
  res.json(cart);
}

async function getUserOrders(req, res) {
  const result = await orderService.listUserOrders(req.user.id, req.validated.query);
  res.json(result);
}

async function getAdminOrders(req, res) {
  const result = await orderService.listAdminOrders(req.validated.query);
  res.json(result);
}

async function getAdminOrder(req, res) {
  const result = await orderService.getAdminOrder(req.validated.params.orderId);
  res.json(result);
}

async function updateAdminOrder(req, res) {
  const result = await orderService.updateAdminOrder(
    req.validated.params.orderId,
    req.validated.body
  );
  res.json(result);
}

module.exports = {
  addItemsToCart,
  addItemToCart,
  updateCart,
  removeCartItem,
  updateCartItemQuantity,
  confirmOrder,
  getCurrentCart,
  getUserOrders,
  getAdminOrders,
  getAdminOrder,
  updateAdminOrder
};

const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const { parsePagination, pageResult } = require('../utils/pagination');
const { runIdempotent } = require('./idempotency.service');

const ORDER_FIELDS = 'user items subtotal shippingPrice total status shippingAddress payment notes statusHistory createdAt updatedAt';

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

async function buildItems(inputItems, session) {
  if (inputItems.length === 0) {
    return [];
  }

  const productIds = [...new Set(inputItems.map(item => item.productId))];
  const products = await Product.find({ _id: { $in: productIds } })
    .select('name price images')
    .session(session)
    .lean();
  const productMap = new Map(products.map(product => [String(product._id), product]));
  const merged = new Map();

  for (const item of inputItems) {
    const product = productMap.get(item.productId);
    if (!product) {
      throw new AppError(404, `Product ${item.productId} was not found.`);
    }

    const size = item.size || '';
    const key = `${item.productId}:${size}`;
    const current = merged.get(key);
    const quantity = (current?.quantity || 0) + item.quantity;
    if (quantity > 99) {
      throw new AppError(400, 'A product quantity cannot exceed 99.');
    }

    merged.set(key, {
      productId: product._id,
      name: product.name,
      price: product.price,
      quantity,
      size,
      image: product.images?.[0] || ''
    });
  }

  return [...merged.values()];
}

function updateTotals(order) {
  order.subtotal = roundMoney(order.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  ));
  order.total = roundMoney(order.subtotal + (order.shippingPrice || 0));
}

async function saveCart(userId, items, action, idempotencyKey) {
  return runIdempotent({
    userId,
    key: idempotencyKey,
    action,
    operation: async session => {
      const rebuiltItems = await buildItems(items, session);
      let order = await Order.findOne({ user: userId, status: 'pending' }).session(session);
      if (!order) {
        order = new Order({
          user: userId,
          status: 'pending',
          items: [],
          statusHistory: [{ status: 'pending', note: 'Cart created.' }]
        });
      }

      order.items = rebuiltItems;
      updateTotals(order);
      await order.save({ session });

      const savedOrder = await Order.findById(order._id).session(session).lean();
      return { success: true, message: 'Cart updated.', order: savedOrder };
    }
  });
}

async function addToCart(userId, item, idempotencyKey) {
  return runIdempotent({
    userId,
    key: idempotencyKey,
    action: 'orders:add-to-cart',
    operation: async session => {
      const [cartItem] = await buildItems([item], session);
      let order = await Order.findOne({ user: userId, status: 'pending' }).session(session);
      if (!order) {
        order = new Order({
          user: userId,
          status: 'pending',
          items: [],
          statusHistory: [{ status: 'pending', note: 'Cart created.' }]
        });
      }

      const existingItem = order.items.find(current =>
        String(current.productId) === String(cartItem.productId) &&
        current.size === cartItem.size
      );
      if (existingItem) {
        if (existingItem.quantity + cartItem.quantity > 99) {
          throw new AppError(400, 'A product quantity cannot exceed 99.');
        }
        existingItem.quantity += cartItem.quantity;
      } else {
        order.items.push(cartItem);
      }

      updateTotals(order);
      await order.save({ session });
      const savedOrder = await Order.findById(order._id).session(session).lean();
      return { success: true, message: 'Item added to cart.', order: savedOrder };
    }
  });
}

async function removeFromCart(userId, productId) {
  return runIdempotent({
    userId,
    action: 'orders:remove-from-cart',
    operation: async session => {
      const order = await Order.findOne({ user: userId, status: 'pending' }).session(session);
      if (!order) {
        throw new AppError(404, 'No pending cart was found.');
      }

      order.items = order.items.filter(item => String(item.productId) !== productId);
      updateTotals(order);
      await order.save({ session });
      return {
        success: true,
        message: 'Item removed.',
        order: await Order.findById(order._id).session(session).lean()
      };
    }
  });
}

async function updateCartProductQuantity(userId, orderId, productId, quantity) {
  return runIdempotent({
    userId,
    action: `orders:update-quantity:${orderId}:${productId}`,
    operation: async session => {
      const order = await Order.findOne({
        _id: orderId,
        user: userId,
        status: 'pending'
      }).session(session);
      if (!order) {
        throw new AppError(404, 'Pending cart was not found.');
      }

      const item = order.items.find(current => String(current.productId) === productId);
      if (!item) {
        throw new AppError(404, 'Product was not found in the cart.');
      }

      item.quantity = quantity;
      updateTotals(order);
      await order.save({ session });
      return {
        success: true,
        message: 'Cart updated.',
        order: await Order.findById(order._id).session(session).lean()
      };
    }
  });
}

async function confirmOrder(userId, orderId, details, idempotencyKey) {
  return runIdempotent({
    userId,
    key: idempotencyKey,
    action: `orders:confirm:${orderId}`,
    operation: async session => {
      const order = await Order.findOne({
        _id: orderId,
        user: userId,
        status: 'pending'
      }).session(session);
      if (!order) {
        const existingOrder = await Order.findById(orderId).session(session).lean();
        if (!existingOrder) {
          throw new AppError(404, 'Order was not found.');
        }
        if (String(existingOrder.user) !== userId) {
          throw new AppError(403, 'You cannot access this order.');
        }
        throw new AppError(409, 'Order has already been confirmed.');
      }
      if (order.items.length === 0) {
        throw new AppError(400, 'Cannot confirm an empty cart.');
      }

      order.shippingAddress = {
        fullName: details.fullName,
        phone: details.phone,
        city: details.city,
        street: details.street,
        country: details.country
      };
      order.payment = { method: details.paymentMethod, notes: details.notes };
      order.notes = details.notes;
      order.status = 'processing';
      order.statusHistory.push({ status: 'processing', note: 'Order confirmed by customer.' });
      await order.save({ session });

      return {
        success: true,
        message: 'Order confirmed.',
        order: await Order.findById(order._id).session(session).lean()
      };
    }
  });
}

async function listUserOrders(userId, query) {
  const { limit, cursor } = parsePagination(query);
  const filter = { user: userId };
  if (query.status) {
    filter.status = query.status;
  }
  if (cursor) {
    filter._id = { $lt: new mongoose.Types.ObjectId(cursor) };
  }

  const documents = await Order.find(filter)
    .select(ORDER_FIELDS)
    .populate('items.productId', 'name price images')
    .sort({ _id: -1 })
    .limit(limit + 1)
    .lean();
  const result = pageResult(documents, limit);
  return { success: true, orders: result.data, pagination: result.pagination };
}

async function getCurrentCart(userId) {
  const order = await Order.findOne({ user: userId, status: 'pending' })
    .select(ORDER_FIELDS)
    .populate('items.productId', 'name price images')
    .lean();

  if (!order) {
    return { items: [], subtotal: 0, shippingPrice: 0, total: 0 };
  }

  return {
    ...order,
    items: order.items.map(item => ({
      ...item,
      image: item.image || item.productId?.images?.[0] || ''
    }))
  };
}

async function listAdminOrders(query) {
  const { limit, cursor } = parsePagination(query);
  const filter = {};
  if (query.status) {
    filter.status = query.status;
  }
  if (cursor) {
    filter._id = { $lt: new mongoose.Types.ObjectId(cursor) };
  }

  const documents = await Order.find(filter)
    .select(ORDER_FIELDS)
    .populate('user', 'firstName lastName email')
    .populate('items.productId', 'name price images')
    .sort({ _id: -1 })
    .limit(limit + 1)
    .lean();
  const result = pageResult(documents, limit);
  return { success: true, orders: result.data, pagination: result.pagination };
}

async function getAdminOrder(orderId) {
  const order = await Order.findById(orderId)
    .select(ORDER_FIELDS)
    .populate('user', 'firstName lastName email')
    .populate('items.productId', 'name price images')
    .lean();
  if (!order) {
    throw new AppError(404, 'Order was not found.');
  }
  return { success: true, order };
}

const statusTransitions = {
  pending: new Set(['processing', 'cancelled']),
  processing: new Set(['shipped', 'cancelled']),
  shipped: new Set(['delivered']),
  delivered: new Set(),
  cancelled: new Set()
};

async function updateAdminOrder(orderId, changes) {
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);
      if (!order) {
        throw new AppError(404, 'Order was not found.');
      }

      if (changes.items) {
        order.items = await buildItems(changes.items, session);
      }
      if (changes.shippingPrice !== undefined) {
        order.shippingPrice = changes.shippingPrice;
      }
      if (changes.status && changes.status !== order.status) {
        if (!statusTransitions[order.status]?.has(changes.status)) {
          throw new AppError(409, `Cannot move order from ${order.status} to ${changes.status}.`);
        }
        order.status = changes.status;
        order.statusHistory.push({
          status: changes.status,
          note: changes.adminNote || `Status changed to ${changes.status}.`
        });
      }

      updateTotals(order);
      await order.save({ session });
      result = await Order.findById(orderId)
        .session(session)
        .populate('user', 'firstName lastName email')
        .populate('items.productId', 'name price images')
        .lean();
    }, {
      readConcern: { level: 'snapshot' },
      writeConcern: { w: 'majority' },
      readPreference: 'primary'
    });
  } finally {
    await session.endSession();
  }

  return { success: true, order: result };
}

module.exports = {
  addToCart,
  saveCart,
  removeFromCart,
  updateCartProductQuantity,
  confirmOrder,
  getCurrentCart,
  listUserOrders,
  listAdminOrders,
  getAdminOrder,
  updateAdminOrder
};

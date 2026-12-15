const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  name: { type: String, required: true, maxlength: 120 },
  price: { type: Number, required: true, min: 0 },
  size: { type: String, default: '', maxlength: 8 },
  image: { type: String, default: '', maxlength: 2048 },
  quantity: { type: Number, required: true, min: 1, max: 99 }
}, { _id: false });

const orderSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  items: {
    type: [orderItemSchema],
    default: []
  },
  subtotal: { type: Number, default: 0, min: 0 },
  shippingPrice: { type: Number, default: 0, min: 0 },
  total: { type: Number, default: 0, min: 0 },
  status: {
    type: String,
    enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled'],
    default: 'pending',
    required: true
  },
  shippingAddress: {
    fullName: { type: String, maxlength: 160 },
    phone: { type: String, maxlength: 32 },
    city: { type: String, maxlength: 120 },
    street: { type: String, maxlength: 240 },
    country: { type: String, maxlength: 120 }
  },
  payment: {
    method: { type: String, enum: ['cash', 'card'] },
    notes: { type: String, maxlength: 1000 }
  },
  notes: { type: String, maxlength: 1000 },
  statusHistory: [{
    status: {
      type: String,
      enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled'],
      required: true
    },
    at: { type: Date, default: Date.now },
    note: { type: String, maxlength: 500 }
  }]
}, {
  timestamps: true,
  versionKey: false
});

orderSchema.index(
  { user: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'pending' },
    name: 'one_pending_order_per_user'
  }
);
orderSchema.index({ user: 1, _id: -1 }, { name: 'user_orders_cursor' });
orderSchema.index({ status: 1, _id: -1 }, { name: 'admin_orders_cursor' });

module.exports = mongoose.model('Order', orderSchema);

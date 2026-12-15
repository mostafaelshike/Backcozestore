const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const cartItemSchema = z.object({
  productId: objectId,
  quantity: z.coerce.number().int().min(1).max(99).default(1),
  size: z.string().trim().max(8).optional().default('')
});

const addCartSchema = cartItemSchema;
const addCartItemsSchema = z.object({
  products: z.array(cartItemSchema).min(1).max(50)
});
const updateCartSchema = z.object({
  items: z.array(cartItemSchema).max(50)
});

const confirmOrderSchema = z.object({
  fullName: z.string().trim().min(1).max(160),
  phone: z.string().trim().min(5).max(32),
  city: z.string().trim().min(1).max(120),
  street: z.string().trim().min(1).max(240),
  country: z.string().trim().min(1).max(120),
  paymentMethod: z.enum(['cash', 'card']),
  notes: z.string().trim().max(1000).optional().default('')
});

const updateOrderProductSchema = z.object({
  quantity: z.coerce.number().int().min(1).max(99)
});

const adminOrderSchema = z.object({
  items: z.array(cartItemSchema).max(50).optional(),
  status: z.enum(['processing', 'shipped', 'delivered', 'cancelled']).optional(),
  shippingPrice: z.coerce.number().finite().min(0).max(1000000).optional(),
  adminNote: z.string().trim().max(500).optional()
}).refine(value => Object.keys(value).length > 0, {
  message: 'At least one order field must be provided.'
});

const orderQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional(),
  cursor: objectId.optional(),
  status: z.enum(['pending', 'processing', 'shipped', 'delivered', 'cancelled']).optional()
});

const orderIdParamsSchema = z.object({ orderId: objectId });
const productIdParamsSchema = z.object({ productId: objectId });
const orderProductParamsSchema = z.object({ orderId: objectId, productId: objectId });

module.exports = {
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
};

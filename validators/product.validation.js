const { z } = require('zod');
const Product = require('../models/Product');

function parseFormArray(value) {
  if (value === undefined || value === null || value === '') {
    return [];
  }
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value !== 'string') {
    return value;
  }
  if (value.trim().startsWith('[')) {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return [value];
}

function parseFormNumber(value) {
  return value === '' || value === undefined ? value : Number(value);
}

const productFields = {
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(5000),
  price: z.preprocess(parseFormNumber, z.number().finite().min(0).max(100000000)),
  category: z.enum(Product.PRODUCT_CATEGORIES),
  sectionType: z.enum(Product.SECTION_TYPES).optional(),
  sizes: z.preprocess(
    parseFormArray,
    z.array(z.enum(Product.PRODUCT_SIZES)).max(7).default([])
  )
};

const createProductSchema = z.object(productFields);
const updateProductSchema = z.object({
  ...productFields,
  existingImages: z.preprocess(
    value => value === undefined ? undefined : parseFormArray(value),
    z.array(z.string().url()).max(5).optional()
  )
});

const productQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional(),
  cursor: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  category: z.enum(Product.PRODUCT_CATEGORIES).optional(),
  q: z.string().trim().max(120).optional(),
  search: z.string().trim().max(120).optional(),
  minPrice: z.coerce.number().finite().min(0).optional(),
  maxPrice: z.coerce.number().finite().min(0).optional()
});

const idParamsSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i)
});

module.exports = {
  createProductSchema,
  updateProductSchema,
  productQuerySchema,
  idParamsSchema
};

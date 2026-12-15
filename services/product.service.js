const mongoose = require('mongoose');
const Product = require('../models/Product');
const cache = require('./cache.service');
const AppError = require('../utils/AppError');
const { parsePagination, pageResult } = require('../utils/pagination');

const CACHE_PREFIX = 'products:';
const PRODUCT_FIELDS = 'name description price images category sizes sectionType createdAt updatedAt';

async function invalidateProductCache() {
  try {
    await cache.deletePrefix(CACHE_PREFIX);
  } catch (error) {
    console.error('Product cache invalidation failed:', error.name || 'CacheError');
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function listProducts(query) {
  const { limit, cursor } = parsePagination(query);
  const normalizedQuery = {
    category: query.category || null,
    search: query.q || query.search || '',
    minPrice: query.minPrice ?? null,
    maxPrice: query.maxPrice ?? null,
    cursor,
    limit
  };
  const cacheKey = `${CACHE_PREFIX}list:${JSON.stringify(normalizedQuery)}`;
  const cached = await cache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  const filter = {};
  if (query.category) {
    filter.category = query.category;
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.price = {};
    if (query.minPrice !== undefined) {
      filter.price.$gte = query.minPrice;
    }
    if (query.maxPrice !== undefined) {
      filter.price.$lte = query.maxPrice;
    }
  }
  const search = query.q || query.search;
  if (search) {
    const expression = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: expression }, { description: expression }];
  }
  if (cursor) {
    filter._id = { $lt: new mongoose.Types.ObjectId(cursor) };
  }

  const documents = await Product.find(filter)
    .select(PRODUCT_FIELDS)
    .sort({ _id: -1 })
    .limit(limit + 1)
    .lean();
  const result = pageResult(documents, limit);
  await cache.set(cacheKey, result);
  return result;
}

async function getProductById(id) {
  const cacheKey = `${CACHE_PREFIX}id:${id}`;
  const cached = await cache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  const product = await Product.findById(id).select(PRODUCT_FIELDS).lean();
  if (!product) {
    throw new AppError(404, 'Product not found.');
  }

  await cache.set(cacheKey, product);
  return product;
}

async function createProduct(productData, images) {
  const product = await Product.create({
    ...productData,
    images: images.map(image => image.url)
  });
  await invalidateProductCache();
  return product;
}

async function updateProduct(id, productData, uploadedImages) {
  const product = await Product.findById(id);
  if (!product) {
    throw new AppError(404, 'Product not found.');
  }

  const currentImages = product.images || [];
  const existingImages = productData.existingImages ?? currentImages;
  if (existingImages.some(image => !currentImages.includes(image))) {
    throw new AppError(400, 'Existing images must belong to this product.');
  }

  const images = [...existingImages, ...uploadedImages.map(image => image.url)];
  if (images.length < 1 || images.length > 5) {
    throw new AppError(400, 'A product must contain between 1 and 5 images.');
  }

  const updates = {
    name: productData.name,
    description: productData.description,
    price: productData.price,
    category: productData.category,
    sectionType: productData.sectionType,
    sizes: productData.sizes,
    images
  };

  for (const [field, value] of Object.entries(updates)) {
    if (value !== undefined) {
      product[field] = value;
    }
  }

  await product.save();
  await invalidateProductCache();
  return product;
}

async function deleteProduct(id) {
  const product = await Product.findByIdAndDelete(id);
  if (!product) {
    throw new AppError(404, 'Product not found.');
  }
  await invalidateProductCache();
  return { message: 'Product deleted.' };
}

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
};

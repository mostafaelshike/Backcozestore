const fs = require('node:fs/promises');
const productService = require('../services/product.service');
const { uploadProductImages, deleteUploadedImages } = require('../services/storage.service');
const AppError = require('../utils/AppError');

async function removeTemporaryFiles(files = []) {
  await Promise.all(files.map(file => fs.rm(file.path, { force: true })));
}

async function listProducts(req, res) {
  const result = await productService.listProducts(req.validated.query);
  res.json(result);
}

async function getProduct(req, res) {
  const product = await productService.getProductById(req.validated.params.id);
  res.json(product);
}

async function createProduct(req, res) {
  let uploadedImages = [];
  let product;
  try {
    if (!req.files?.length) {
      throw new AppError(400, 'At least one product image is required.');
    }
    uploadedImages = await uploadProductImages(req.files || []);
    product = await productService.createProduct(req.validated.body, uploadedImages);
  } catch (error) {
    await deleteUploadedImages(uploadedImages);
    throw error;
  } finally {
    await removeTemporaryFiles(req.files);
  }
  res.status(201).json(product);
}

async function updateProduct(req, res) {
  let uploadedImages = [];
  let product;
  try {
    uploadedImages = await uploadProductImages(req.files || []);
    product = await productService.updateProduct(
      req.validated.params.id,
      req.validated.body,
      uploadedImages
    );
  } catch (error) {
    await deleteUploadedImages(uploadedImages);
    throw error;
  } finally {
    await removeTemporaryFiles(req.files);
  }
  res.json(product);
}

async function deleteProduct(req, res) {
  const result = await productService.deleteProduct(req.validated.params.id);
  res.json(result);
}

module.exports = {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct
};

const express = require('express');
const fs = require('node:fs/promises');
const multer = require('multer');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const productController = require('../controllers/product.controller');
const { verifyToken, verifyAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const AppError = require('../utils/AppError');
const {
  createProductSchema,
  updateProductSchema,
  productQuerySchema,
  idParamsSchema
} = require('../validators/product.validation');

const router = express.Router();
const upload = multer({
  storage: multer.diskStorage({
    destination: process.env.UPLOAD_TEMP_DIR || os.tmpdir(),
    filename(req, file, callback) {
      callback(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`);
    }
  }),
  limits: {
    fileSize: 4 * 1024 * 1024,
    files: 5,
    fields: 12,
    fieldSize: 16 * 1024
  },
  fileFilter(req, file, callback) {
    const imageExtension = /\.(?:avif|bmp|gif|heic|heif|ico|jpe?g|png|tiff?|webp)$/i.test(file.originalname);
    if (!file.mimetype.startsWith('image/') && !imageExtension) {
      return callback(new AppError(400, 'Only valid image files are accepted.'));
    }
    callback(null, true);
  }
});

async function limitTotalUploadSize(req, res, next) {
  const files = req.files || [];
  const totalSize = files.reduce((total, file) => total + file.size, 0);

  if (totalSize <= 4 * 1024 * 1024) {
    return next();
  }

  await Promise.all(files.map(file => fs.rm(file.path, { force: true })));
  next(new AppError(413, 'The total image upload size must not exceed 4 MiB.'));
}

router.get(
  '/',
  validate({ query: productQuerySchema }),
  productController.listProducts
);
router.get(
  '/:id',
  validate({ params: idParamsSchema }),
  productController.getProduct
);
router.post(
  '/',
  verifyToken,
  verifyAdmin,
  upload.array('images', 5),
  limitTotalUploadSize,
  validate({ body: createProductSchema }),
  productController.createProduct
);
router.put(
  '/:id',
  verifyToken,
  verifyAdmin,
  validate({ params: idParamsSchema }),
  upload.array('images', 5),
  limitTotalUploadSize,
  validate({ body: updateProductSchema }),
  productController.updateProduct
);
router.delete(
  '/:id',
  verifyToken,
  verifyAdmin,
  validate({ params: idParamsSchema }),
  productController.deleteProduct
);

module.exports = router;

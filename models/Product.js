const mongoose = require('mongoose');

const PRODUCT_CATEGORIES = ['Men', 'Women', 'Kids', 'Bag', 'Shoes', 'Watches'];
const PRODUCT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
const SECTION_TYPES = ['Clothing', 'Accessories', 'Electronics'];

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 120
  },
  description: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 5000
  },
  price: {
    type: Number,
    required: true,
    min: 0,
    max: 100000000
  },
  images: {
    type: [String],
    required: true,
    validate: {
      validator: images => images.length >= 1 && images.length <= 5,
      message: 'A product must contain between 1 and 5 images.'
    }
  },
  category: {
    type: String,
    enum: PRODUCT_CATEGORIES,
    required: true
  },
  sectionType: {
    type: String,
    enum: SECTION_TYPES
  },
  sizes: [{
    type: String,
    enum: PRODUCT_SIZES
  }]
}, {
  timestamps: true,
  versionKey: false
});

productSchema.index({ category: 1, _id: -1 }, { name: 'products_by_category_cursor' });

module.exports = mongoose.model('Product', productSchema);
module.exports.PRODUCT_CATEGORIES = PRODUCT_CATEGORIES;
module.exports.PRODUCT_SIZES = PRODUCT_SIZES;
module.exports.SECTION_TYPES = SECTION_TYPES;

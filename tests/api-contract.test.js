const assert = require('node:assert/strict');
const test = require('node:test');
const { productQuerySchema, createProductSchema } = require('../validators/product.validation');
const { parsePagination, pageResult } = require('../utils/pagination');

test('pagination caps page size and emits a stable next cursor', () => {
  const pagination = parsePagination({ limit: '1000' });
  assert.equal(pagination.limit, 50);

  const result = pageResult([
    { _id: 'first' },
    { _id: 'second' },
    { _id: 'third' }
  ], 2);

  assert.deepEqual(result, {
    data: [{ _id: 'first' }, { _id: 'second' }],
    pagination: { limit: 2, hasMore: true, nextCursor: 'second' }
  });
});

test('product query validation rejects oversized limits and malformed cursors', () => {
  assert.equal(productQuerySchema.safeParse({ limit: 51 }).success, false);
  assert.equal(productQuerySchema.safeParse({ cursor: 'not-an-object-id' }).success, false);
  assert.equal(productQuerySchema.safeParse({ limit: 50 }).success, true);
});

test('product input strips privileged fields and rejects invalid values', () => {
  const result = createProductSchema.safeParse({
    name: 'Jacket',
    description: 'Everyday jacket',
    price: '49.99',
    category: 'Men',
    sizes: ['M'],
    role: 'admin'
  });

  assert.equal(result.success, true);
  assert.equal(Object.hasOwn(result.data, 'role'), false);
  assert.equal(createProductSchema.safeParse({
    name: 'Jacket',
    description: 'Everyday jacket',
    price: '-1',
    category: 'Men',
    sizes: []
  }).success, false);
});

const fs = require('node:fs');
const { pipeline } = require('node:stream/promises');
const { cloudinary, configured } = require('../config/cloudinary');
const AppError = require('../utils/AppError');

function assertStorageConfigured() {
  if (!configured) {
    throw new AppError(503, 'Product image storage is not configured.');
  }
}

async function validateImageFile(file) {
  const handle = await fs.promises.open(file.path, 'r');
  const header = Buffer.alloc(128);
  let bytesRead;
  try {
    ({ bytesRead } = await handle.read(header, 0, header.length, 0));
  } finally {
    await handle.close();
  }

  const bytes = header.subarray(0, bytesRead);
  const ascii = bytes.toString('latin1');
  const isIsoBmff = bytes.toString('ascii', 4, 8) === 'ftyp';
  const isAvif =
    isIsoBmff &&
    /(?:avif|avis|mif1|msf1)/i.test(ascii.slice(8, 64));
  const isHeif =
    isIsoBmff &&
    /(?:heic|heix|hevc|hevx|mif1|msf1)/i.test(ascii.slice(8, 64));
  const validSignature = (
    (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
    (
      bytes.toString('ascii', 0, 4) === 'RIFF' &&
      bytes.toString('ascii', 8, 12) === 'WEBP'
    ) ||
    isAvif ||
    isHeif ||
    bytes.subarray(0, 6).toString('ascii').startsWith('GIF8') ||
    bytes.subarray(0, 2).equals(Buffer.from('BM', 'ascii')) ||
    (bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
    (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a)
  );

  if (!validSignature) {
    throw new AppError(400, 'Only valid image files are accepted.');
  }
}

function uploadFile(file) {
  return new Promise((resolve, reject) => {
    const destination = cloudinary.uploader.upload_stream({
      folder: 'coze_store',
      resource_type: 'image',
      transformation: [{ width: 800, height: 800, crop: 'limit' }]
    }, (error, result) => {
      if (error) {
        reject(error);
      } else {
        if (!result) {
          reject(new Error('Cloudinary returned no upload result.'));
          return;
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id
        });
      }
    });

    pipeline(fs.createReadStream(file.path), destination).catch(reject);
  });
}

async function uploadProductImages(files) {
  if (files.length === 0) {
    return [];
  }
  assertStorageConfigured();
  for (const file of files) {
    await validateImageFile(file);
  }

  const uploaded = [];
  try {
    for (const file of files) {
      uploaded.push(await uploadFile(file));
    }
    return uploaded;
  } catch (error) {
    await deleteUploadedImages(uploaded);
    throw error;
  }
}

async function deleteUploadedImages(images) {
  if (!configured || images.length === 0) {
    return;
  }

  const results = await Promise.allSettled(
    images.map(image => cloudinary.uploader.destroy(image.publicId, {
      invalidate: true,
      resource_type: 'image'
    }))
  );
  const failures = results.filter(result => result.status === 'rejected');
  if (failures.length > 0) {
    console.error('Cloudinary cleanup failed for one or more uploaded images.');
  }
}

module.exports = { uploadProductImages, deleteUploadedImages };

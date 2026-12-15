const mongoose = require('mongoose');
const multer = require('multer');
const AppError = require('../utils/AppError');

function notFound(req, res, next) {
  next(new AppError(404, 'Route not found.'));
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = error.statusCode || 500;
  let message = error.isOperational ? error.message : 'Internal server error.';
  let details = error.isOperational ? error.details : undefined;

  if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Request validation failed.';
    details = Object.values(error.errors).map(item => ({
      field: item.path,
      message: item.message
    }));
  } else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = 'Invalid identifier or value.';
  } else if (error.code === 11000) {
    statusCode = 409;
    message = 'A record with the supplied unique value already exists.';
  } else if (error instanceof multer.MulterError) {
    statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = error.code === 'LIMIT_FILE_SIZE'
      ? 'Uploaded file exceeds the allowed size.'
      : 'Invalid file upload.';
  } else if (error.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body exceeds the allowed size.';
  } else if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Request body contains invalid JSON.';
  }

  if (statusCode >= 500) {
    console.error({
      requestId: req.id,
      name: error.name,
      message: error.message,
      stack: error.stack
    });
  }

  const response = { success: false, message };
  if (details) {
    response.errors = details;
  }

  res.status(statusCode).json(response);
}

module.exports = { notFound, errorHandler };

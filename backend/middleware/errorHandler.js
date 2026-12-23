const multer = require('multer');
const ApiError = require('../utils/ApiError');
const env = require('../config/env');

function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Terjadi kesalahan pada server.';
  let details = err.details || null;

  if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = `Ukuran file maksimal ${env.maxUploadMb} MB.`;
    } else {
      message = `Gagal mengunggah file: ${err.message}`;
    }
  } else if (err.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    message = 'Data sudah terdaftar (duplikat).';
  } else if (err.code === 'ER_ROW_IS_REFERENCED_2') {
    statusCode = 409;
    message = 'Data tidak dapat dihapus karena masih digunakan pada transaksi lain.';
  } else if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    statusCode = 400;
    message = 'Referensi data terkait tidak ditemukan.';
  }

  if (statusCode >= 500 && env.isProd) {
    message = 'Terjadi kesalahan internal pada server.';
    details = null;
  }

  if (!env.isProd && statusCode >= 500) {
    console.error('[CP-BMS Error]', err);
  }

  const payload = { success: false, message };
  if (details) payload.details = details;
  return res.status(statusCode).json(payload);
}

module.exports = { notFoundHandler, errorHandler };

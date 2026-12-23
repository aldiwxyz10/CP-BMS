const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const env = require('./config/env');
const apiRoutes = require('./routes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Security & logging
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: env.frontendUrl,
    credentials: true,
  })
);
if (!env.isProd) {
  app.use(morgan('dev'));
}

// Body & cookie parsers
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());

// Static files untuk gambar produk (publik). Bukti pembayaran dilindungi endpoint terautentikasi.
app.use('/uploads/products', express.static(path.resolve(__dirname, 'uploads', 'products')));

// REST API Routes
app.use('/api', apiRoutes);

// 404 & Error Handler
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;

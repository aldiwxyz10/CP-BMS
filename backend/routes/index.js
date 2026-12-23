const express = require('express');
const authRoutes = require('./authRoutes');
const categoryRoutes = require('./categoryRoutes');
const productRoutes = require('./productRoutes');
const inventoryRoutes = require('./inventoryRoutes');
const cartRoutes = require('./cartRoutes');
const shippingRoutes = require('./shippingRoutes');
const orderRoutes = require('./orderRoutes');
const paymentRoutes = require('./paymentRoutes');
const posRoutes = require('./posRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const reportRoutes = require('./reportRoutes');
const commentRoutes = require('./commentRoutes');
const adminAccountRoutes = require('./adminAccountRoutes');
const { ok } = require('../utils/response');
const env = require('../config/env');

const router = express.Router();

router.get('/health', (_req, res) => {
  ok(
    res,
    {
      service: 'CP-BMS API',
      status: 'running',
      store: env.store.name,
      lowStockThreshold: env.lowStockThreshold,
      maxUploadMb: env.maxUploadMb,
      timestamp: new Date().toISOString(),
    },
    'API CP-BMS berjalan dengan baik.'
  );
});

router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/cart', cartRoutes);
router.use('/shipping', shippingRoutes);
router.use('/orders', orderRoutes);
router.use('/payments', paymentRoutes);
router.use('/pos', posRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/reports', reportRoutes);
router.use('/comments', commentRoutes);
router.use('/admins', adminAccountRoutes);

module.exports = router;

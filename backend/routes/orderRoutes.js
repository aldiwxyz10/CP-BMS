const express = require('express');
const orderController = require('../controllers/orderController');
const { authenticate, requireAdmin, requireCustomer } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  idParamSchema,
  createOrderSchema,
  updateOrderStatusSchema,
  updateShippingSchema,
} = require('../validators/orderValidator');

const router = express.Router();

// Pelanggan
router.post(
  '/',
  authenticate,
  requireCustomer,
  validate({ body: createOrderSchema }),
  orderController.createOrder
);
router.get('/my', authenticate, requireCustomer, orderController.listMyOrders);
router.post(
  '/:id/received',
  authenticate,
  requireCustomer,
  validate({ params: idParamSchema }),
  orderController.markOrderReceived
);

// Admin / Kasir
router.get('/', authenticate, requireAdmin, orderController.listAllOrders);
router.patch(
  '/:id/status',
  authenticate,
  requireAdmin,
  validate({ params: idParamSchema, body: updateOrderStatusSchema }),
  orderController.updateOrderStatus
);
router.patch(
  '/:id/shipping',
  authenticate,
  requireAdmin,
  validate({ params: idParamSchema, body: updateShippingSchema }),
  orderController.updateShipping
);

router.get(
  '/:id/resi',
  authenticate,
  requireAdmin,
  validate({ params: idParamSchema }),
  orderController.printResi
);

// Detail pesanan (pemilik pelanggan atau admin/kasir)
router.get('/:id', authenticate, validate({ params: idParamSchema }), orderController.getOrderDetail);

module.exports = router;

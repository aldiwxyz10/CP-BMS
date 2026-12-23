const express = require('express');
const paymentController = require('../controllers/paymentController');
const { authenticate, requireAdmin, requireCustomer } = require('../middleware/auth');
const { uploadPaymentProof } = require('../middleware/upload');
const validate = require('../middleware/validate');
const {
  idParamSchema,
  idPesananParamSchema,
  submitPaymentSchema,
  verifyPaymentSchema,
} = require('../validators/orderValidator');

const router = express.Router();

// Publik (info rekening transfer toko)
router.get('/bank-info', paymentController.getBankInfo);

// Pelanggan upload bukti transfer manual
router.post(
  '/order/:idPesanan',
  authenticate,
  requireCustomer,
  validate({ params: idPesananParamSchema }),
  uploadPaymentProof.single('bukti_bayar'),
  validate({ body: submitPaymentSchema }),
  paymentController.submitPaymentProof
);

// Bukti pembayaran dilindungi (hanya pemilik pesanan atau admin/kasir)
router.get(
  '/:id/proof',
  authenticate,
  validate({ params: idParamSchema }),
  paymentController.streamProofImage
);

// Admin / Kasir
router.get('/', authenticate, requireAdmin, paymentController.listPayments);
router.patch(
  '/:id/verify',
  authenticate,
  requireAdmin,
  validate({ params: idParamSchema, body: verifyPaymentSchema }),
  paymentController.verifyPayment
);

module.exports = router;

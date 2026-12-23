const express = require('express');
const posController = require('../controllers/posController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParamSchema, createPosTransactionSchema } = require('../validators/posValidator');

const router = express.Router();

router.use(authenticate, requireAdmin);

router.get('/transactions', posController.listTransactions);
router.post(
  '/transactions',
  validate({ body: createPosTransactionSchema }),
  posController.createTransaction
);
router.get(
  '/transactions/:id',
  validate({ params: idParamSchema }),
  posController.getTransactionDetail
);
router.get(
  '/transactions/:id/receipt',
  validate({ params: idParamSchema }),
  posController.printReceipt
);

module.exports = router;

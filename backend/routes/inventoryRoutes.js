const express = require('express');
const inventoryController = require('../controllers/inventoryController');
const { authenticate, requireAdmin, requireRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { stockAdjustSchema } = require('../validators/catalogValidator');

const router = express.Router();

router.get('/summary', authenticate, requireAdmin, inventoryController.getInventorySummary);
router.get('/movements', authenticate, requireAdmin, inventoryController.listMovements);
router.post(
  '/adjust',
  authenticate,
  requireRoles('admin'),
  validate({ body: stockAdjustSchema }),
  inventoryController.adjustStock
);

module.exports = router;

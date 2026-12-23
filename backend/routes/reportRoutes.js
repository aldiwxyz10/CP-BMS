const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireAdmin);
router.get('/sales', reportController.getSalesReport);
router.get('/sales/pdf', reportController.exportSalesPdf);
router.get('/sales/excel', reportController.exportSalesExcel);

module.exports = router;

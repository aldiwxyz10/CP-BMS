const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireAdmin);
router.get('/', reportController.getDashboard);

module.exports = router;

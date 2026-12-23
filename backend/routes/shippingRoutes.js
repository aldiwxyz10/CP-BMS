const express = require('express');
const shippingController = require('../controllers/shippingController');

const router = express.Router();

router.get('/methods', shippingController.listShippingMethods);

module.exports = router;

const express = require('express');
const cartController = require('../controllers/cartController');
const { authenticate, requireCustomer } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  idParamSchema,
  addCartItemSchema,
  updateCartItemSchema,
} = require('../validators/orderValidator');

const router = express.Router();

router.use(authenticate, requireCustomer);

router.get('/', cartController.getCart);
router.post('/', validate({ body: addCartItemSchema }), cartController.addToCart);
router.put(
  '/:id',
  validate({ params: idParamSchema, body: updateCartItemSchema }),
  cartController.updateCartItem
);
router.delete('/:id', validate({ params: idParamSchema }), cartController.removeCartItem);
router.delete('/', cartController.clearCart);

module.exports = router;

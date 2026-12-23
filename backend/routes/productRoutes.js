const express = require('express');
const productController = require('../controllers/productController');
const { authenticate, optionalAuth, requireRoles } = require('../middleware/auth');
const { uploadProductImage } = require('../middleware/upload');
const validate = require('../middleware/validate');
const {
  idParamSchema,
  productCreateSchema,
  productUpdateSchema,
  productStatusSchema,
} = require('../validators/catalogValidator');

const router = express.Router();

// Publik (optionalAuth memungkinkan admin melihat produk nonaktif jika diminta)
router.get('/', optionalAuth, productController.listProducts);
router.get('/:idOrSlug', optionalAuth, productController.getProduct);

// Khusus Admin
router.post(
  '/',
  authenticate,
  requireRoles('admin'),
  uploadProductImage.single('gambar'),
  validate({ body: productCreateSchema }),
  productController.createProduct
);
router.put(
  '/:id',
  authenticate,
  requireRoles('admin'),
  uploadProductImage.single('gambar'),
  validate({ params: idParamSchema, body: productUpdateSchema }),
  productController.updateProduct
);
router.patch(
  '/:id/status',
  authenticate,
  requireRoles('admin'),
  validate({ params: idParamSchema, body: productStatusSchema }),
  productController.updateProductStatus
);
router.delete(
  '/:id',
  authenticate,
  requireRoles('admin'),
  validate({ params: idParamSchema }),
  productController.deleteProduct
);

module.exports = router;

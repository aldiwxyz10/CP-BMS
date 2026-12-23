const express = require('express');
const categoryController = require('../controllers/categoryController');
const { authenticate, requireRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParamSchema, categoryBodySchema } = require('../validators/catalogValidator');

const router = express.Router();

// Publik
router.get('/', categoryController.listCategories);
router.get('/:id', validate({ params: idParamSchema }), categoryController.getCategory);

// Khusus Admin
router.post(
  '/',
  authenticate,
  requireRoles('admin'),
  validate({ body: categoryBodySchema }),
  categoryController.createCategory
);
router.put(
  '/:id',
  authenticate,
  requireRoles('admin'),
  validate({ params: idParamSchema, body: categoryBodySchema }),
  categoryController.updateCategory
);
router.delete(
  '/:id',
  authenticate,
  requireRoles('admin'),
  validate({ params: idParamSchema }),
  categoryController.deleteCategory
);

module.exports = router;

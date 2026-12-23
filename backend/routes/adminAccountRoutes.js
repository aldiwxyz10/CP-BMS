const express = require('express');
const adminAccountController = require('../controllers/adminAccountController');
const { authenticate, requireRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  idParamSchema,
  adminCreateSchema,
  adminUpdateSchema,
} = require('../validators/adminExtrasValidator');

const router = express.Router();

router.use(authenticate, requireRoles('admin'));

router.get('/', adminAccountController.listAdmins);
router.post('/', validate({ body: adminCreateSchema }), adminAccountController.createAdmin);
router.put(
  '/:id',
  validate({ params: idParamSchema, body: adminUpdateSchema }),
  adminAccountController.updateAdmin
);
router.delete('/:id', validate({ params: idParamSchema }), adminAccountController.deleteAdmin);

module.exports = router;

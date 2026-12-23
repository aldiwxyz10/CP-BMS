const express = require('express');
const authController = require('../controllers/authController');
const { authenticate, requireCustomer } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  themeSchema,
} = require('../validators/authValidator');

const router = express.Router();

// Publik
router.post('/register', validate({ body: registerSchema }), authController.registerCustomer);
router.post('/login', validate({ body: loginSchema }), authController.loginUnified);
router.post('/admin/login', validate({ body: loginSchema }), authController.loginAdmin);
router.post('/logout', authController.logout);

// Terautentikasi
router.get('/me', authenticate, authController.getMe);
router.put(
  '/profile',
  authenticate,
  requireCustomer,
  validate({ body: updateProfileSchema }),
  authController.updateProfile
);
router.put(
  '/password',
  authenticate,
  validate({ body: changePasswordSchema }),
  authController.changePassword
);
router.patch(
  '/theme',
  authenticate,
  validate({ body: themeSchema }),
  authController.updateTheme
);

module.exports = router;

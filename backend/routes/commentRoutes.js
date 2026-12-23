const express = require('express');
const commentController = require('../controllers/commentController');
const { authenticate, requireAdmin, requireCustomer } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  idParamSchema,
  commentBodySchema,
  commentStatusSchema,
} = require('../validators/adminExtrasValidator');

const router = express.Router();

// Publik & pelanggan
router.get('/product/:idProduk', commentController.listProductComments);
router.post(
  '/product/:idProduk',
  authenticate,
  requireCustomer,
  validate({ body: commentBodySchema }),
  commentController.createComment
);

// Moderasi Admin
router.get('/', authenticate, requireAdmin, commentController.listAllComments);
router.patch(
  '/:id/status',
  authenticate,
  requireAdmin,
  validate({ params: idParamSchema, body: commentStatusSchema }),
  commentController.updateCommentStatus
);
router.delete(
  '/:id',
  authenticate,
  requireAdmin,
  validate({ params: idParamSchema }),
  commentController.deleteComment
);

module.exports = router;

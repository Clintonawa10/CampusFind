const express = require('express');
const router = express.Router();

const {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory
} = require('../controllers/category.controller');

const {
  authenticateUser,
  requireAdmin
} = require('../middleware/auth.middleware');

// Public: the report form and browse filters need these.
router.get('/', getCategories);
router.get('/:id', getCategoryById);

// Administrator-only management
router.post('/', authenticateUser, requireAdmin, createCategory);
router.put('/:id', authenticateUser, requireAdmin, updateCategory);
router.delete('/:id', authenticateUser, requireAdmin, deleteCategory);

module.exports = router;

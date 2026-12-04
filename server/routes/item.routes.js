const express = require('express');
const router = express.Router();

const {
  getItems,
  getLatestItems,
  getItemById,
  getMyItems,
  createItem,
  updateItem,
  deleteItem,
  uploadItemImage,
  markItemRecovered,
  getPendingItems,
  reviewItem
} = require('../controllers/item.controller');

const {
  authenticateUser,
  requireAdmin
} = require('../middleware/auth.middleware');

const upload = require('../middleware/upload.middleware');

// Public routes
router.get('/', getItems);

// Protected routes
// Keep /latest and /mine before /:id.
router.get('/latest', authenticateUser, getLatestItems);

router.get('/mine', authenticateUser, getMyItems);

router.post('/', authenticateUser, createItem);

// Administrator moderation routes
// Keep /pending before /:id.
router.get(
  '/pending',
  authenticateUser,
  requireAdmin,
  getPendingItems
);

router.patch(
  '/:id/review',
  authenticateUser,
  requireAdmin,
  reviewItem
);

// Upload item image
router.post(
  '/:id/images',
  authenticateUser,
  upload.single('image'),
  uploadItemImage
);

// Update and delete items
router.put('/:id', authenticateUser, updateItem);

router.delete('/:id', authenticateUser, deleteItem);

// Mark a found item as recovered
router.patch('/:id/recover', authenticateUser, markItemRecovered);

// Public item details
router.get('/:id', getItemById);

module.exports = router;
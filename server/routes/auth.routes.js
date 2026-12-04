
const express = require('express');
const router = express.Router();

const {
  register,
  login,
  getCurrentUser,
  logout,
  adminDashboard
} = require('../controllers/auth.controller');

const {
  authenticateUser,
  requireAdmin
} = require('../middleware/auth.middleware');

// Public routes
router.post('/register', register);
router.post('/login', login);

// Protected routes
router.get('/me', authenticateUser, getCurrentUser);
router.post('/logout', authenticateUser, logout);

// Administrator-only route (for testing permissions)
router.get(
  '/admin-test',
  authenticateUser,
  requireAdmin,
  adminDashboard
);

module.exports = router;

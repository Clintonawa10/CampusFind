
const express = require('express');
const router = express.Router();

const {
  createClaim,
  getMyClaims,
  getClaimsForMyItems,
  reviewClaim
} = require('../controllers/claim.controller');

const { authenticateUser } = require('../middleware/auth.middleware');

// All claim routes require authentication
router.use(authenticateUser);

// Submit a new claim
router.post('/', createClaim);

// View claims submitted by the logged-in student
router.get('/mine', getMyClaims);

// View claims against the logged-in user's items
router.get('/received', getClaimsForMyItems);

// Approve or reject a claim
router.patch('/:id/review', reviewClaim);

module.exports = router;

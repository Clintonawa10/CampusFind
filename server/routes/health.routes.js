
const express = require('express');
const router = express.Router();

// Backend health check
router.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'CampusFind API is running successfully',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;

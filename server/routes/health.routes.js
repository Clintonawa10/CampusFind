const router = require("express").Router();

router.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "CampusFind API is healthy",
    timestamp: new Date().toISOString()
  });
});

module.exports = router;

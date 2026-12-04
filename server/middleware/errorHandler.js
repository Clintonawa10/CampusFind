function notFound(req, res, _next) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
}

function errorHandler(err, _req, res, next) {
  if (res.headersSent) return next(err);

  console.error(err);

  // Friendly messages for common client mistakes (previously these were 500s).
  if (err.name === 'MulterError') {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'The image must be 5 MB or smaller.'
        : 'The image upload failed. Please try again.';
    return res.status(400).json({ success: false, message });
  }

  if (err.message === 'Only JPG, PNG and WEBP images are allowed.') {
    return res.status(400).json({ success: false, message: err.message });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'The request body contains invalid JSON.'
    });
  }

  const status = err.status || 500;

  res.status(status).json({
    success: false,
    message:
      process.env.NODE_ENV === 'production' && status === 500
        ? 'An unexpected server error occurred.'
        : err.message
  });
}

module.exports = { notFound, errorHandler };

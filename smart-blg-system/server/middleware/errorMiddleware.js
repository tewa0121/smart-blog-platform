exports.notFound = (req, res) =>
  res.status(404).json({ message: 'The requested resource was not found.' });

exports.errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  let status = err.statusCode || err.status || 500;
  if (err.code === 'LIMIT_FILE_SIZE') status = 413;
  if (err.code === 'ER_DUP_ENTRY') status = 409;
  if (err.code === 'ER_NO_REFERENCED_ROW_2') status = 400;
  if (err.code === 'ER_ROW_IS_REFERENCED_2') status = 409;
  if (err.type === 'entity.parse.failed') status = 400;

  if (status >= 500) console.error(err);
  else console.warn(`${req.method} ${req.originalUrl}: ${err.message}`);

  const safeMessages = {
    LIMIT_FILE_SIZE: 'Image is too large. Maximum size is 5 MB.',
    ER_DUP_ENTRY: 'A record with these details already exists.',
    ER_NO_REFERENCED_ROW_2: 'The selected related record does not exist.',
    ER_ROW_IS_REFERENCED_2: 'This record is still in use and cannot be deleted.',
  };
  const message = safeMessages[err.code]
    || (err.type === 'entity.parse.failed' ? 'The request body contains invalid JSON.' : null)
    || (status < 500 ? err.message : 'An unexpected server error occurred.');
  res.status(status).json({ message });
};

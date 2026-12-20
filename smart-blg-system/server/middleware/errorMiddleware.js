const { isProd, isTest } = require('../config/env');

exports.notFound = (req, res) =>
  res.status(404).json({ message: `Route not found: ${req.method} ${req.path}` });

// Only messages that were written to be shown (HttpError, body-parser 4xx)
// reach the client. Database and unexpected errors are logged and replaced
// by a generic message.
exports.errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'This item already exists' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON body' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Request is too large' });

  const status = err.status || err.statusCode;
  if (status && status < 500 && err.expose !== false) {
    return res.status(status).json({ message: err.message });
  }

  if (!isTest) console.error(err);
  const body = { message: 'Something went wrong on our side. Please try again.' };
  if (!isProd && !isTest) body.detail = err.message;
  res.status(500).json(body);
};

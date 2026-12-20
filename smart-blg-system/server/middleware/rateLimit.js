const { rateLimit } = require('express-rate-limit');

const make = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message },
  });

// Login, register, password reset: slow down guessing attacks.
exports.authLimiter = make(
  15 * 60 * 1000,
  Number(process.env.AUTH_RATE_MAX || 20),
  'Too many attempts. Please wait a few minutes and try again.'
);

// Whole API.
exports.apiLimiter = make(
  60 * 1000,
  Number(process.env.API_RATE_MAX || 300),
  'Too many requests. Please slow down.'
);

// Writing comments.
exports.commentLimiter = make(60 * 1000, Number(process.env.COMMENT_RATE_MAX || 10), 'You are commenting too fast. Please wait a moment.');

const router = require('express').Router();
const c = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/rateLimit');

router.post('/register', authLimiter, c.register);
router.post('/login', authLimiter, c.login);
router.post('/forgot-password', authLimiter, c.forgotPassword);
router.post('/reset-password', authLimiter, c.resetPassword);
router.post('/verify-email', authLimiter, c.verifyEmail);
router.post('/resend-verification', protect, authLimiter, c.resendVerification);
router.get('/me', protect, c.me);

module.exports = router;

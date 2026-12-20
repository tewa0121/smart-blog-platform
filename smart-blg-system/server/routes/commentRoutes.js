const router = require('express').Router();
const c = require('../controllers/commentController');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { commentLimiter } = require('../middleware/rateLimit');

router.get('/mine', protect, c.getMyComments);
router.get('/post/:postId', optionalAuth, c.getComments);
router.post('/post/:postId', protect, commentLimiter, c.addComment);
router.put('/:id', protect, c.updateComment);
router.delete('/:id', protect, c.deleteComment);

module.exports = router;

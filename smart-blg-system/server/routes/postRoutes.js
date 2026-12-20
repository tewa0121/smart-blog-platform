const router = require('express').Router();
const c = require('../controllers/postController');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const upload = require('../middleware/uploadMiddleware');

const writers = ['Admin', 'Editor', 'Author', 'Contributor'];

router.get('/', optionalAuth, c.getPublished);
router.get('/featured', optionalAuth, c.getFeatured);
router.get('/feed', protect, c.getFeed);
router.get('/bookmarks', protect, c.getBookmarks);
router.get('/mine', protect, authorize(...writers), c.getMyPosts);
router.get('/manage/all', protect, authorize('Admin', 'Editor'), c.getAllForManagement);
router.post('/images', protect, authorize(...writers), upload('image'), c.uploadInlineImage);

router.get('/:id', optionalAuth, c.getPost);
router.get('/:id/related', optionalAuth, c.getRelated);
router.post('/:id/view', c.countView);
router.post('/:id/like', protect, c.toggleLike);
router.post('/:id/bookmark', protect, c.toggleBookmark);

router.post('/', protect, authorize(...writers), upload('image'), c.createPost);
router.put('/:id', protect, authorize(...writers), upload('image'), c.updatePost);
router.patch('/:id/review', protect, authorize('Admin', 'Editor'), c.reviewPost);
router.patch('/:id/feature', protect, authorize('Admin', 'Editor'), c.setFeatured);
router.delete('/:id', protect, authorize(...writers), c.deletePost);

module.exports = router;

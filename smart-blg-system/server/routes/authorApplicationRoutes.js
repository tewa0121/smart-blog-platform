const router = require('express').Router();
const c = require('../controllers/authorApplicationController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);
router.get('/mine', c.mine);
router.post('/', c.apply);
router.get('/', authorize('Admin'), c.list);
router.patch('/:id/review', authorize('Admin'), c.review);

module.exports = router;

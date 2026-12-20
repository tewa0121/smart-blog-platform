const router = require('express').Router();
const c = require('../controllers/authorRequestController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);
router.post('/', authorize('Subscriber'), c.create);
router.get('/mine', c.mine);
router.get('/', authorize('Admin'), c.list);
router.patch('/:id', authorize('Admin'), c.decide);

module.exports = router;

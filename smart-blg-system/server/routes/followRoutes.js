const router = require('express').Router();
const c = require('../controllers/followController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.get('/mine', c.myFollows);
router.post('/', c.toggleFollow);

module.exports = router;

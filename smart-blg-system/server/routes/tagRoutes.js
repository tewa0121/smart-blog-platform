const router = require('express').Router();
router.get('/', require('../controllers/tagController').getTags);
module.exports = router;

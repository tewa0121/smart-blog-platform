const router = require('express').Router();
const { getAuthor } = require('../controllers/authorController');

router.get('/:username', getAuthor);

module.exports = router;

const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/tags  most used tags on published posts
exports.getTags = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT t.tag_name, t.slug, COUNT(*) AS post_count
     FROM tags t JOIN post_tags pt ON pt.tag_id = t.tag_id JOIN posts p ON p.post_id = pt.post_id
     WHERE p.status = 'Published' GROUP BY t.tag_id, t.tag_name, t.slug
     ORDER BY post_count DESC, t.tag_name LIMIT 20`
  );
  res.json(rows);
});

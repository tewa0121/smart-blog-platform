const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');

exports.getAuthor = asyncHandler(async (req, res) => {
  const username = String(req.params.username || '').trim();
  const [[author]] = await pool.query(
    `SELECT u.user_id, u.full_name, u.username, u.created_at,
            COUNT(p.post_id) AS published_count
     FROM users u JOIN roles r ON r.role_id = u.role_id
     LEFT JOIN posts p ON p.user_id = u.user_id AND p.status = 'Published'
     WHERE u.username = ? AND r.role_name IN ('Author','Admin','Editor')
     GROUP BY u.user_id, u.full_name, u.username, u.created_at`,
    [username]
  );
  if (!author) return res.status(404).json({ message: 'Author not found.' });
  const [posts] = await pool.query(
    `SELECT p.post_id, p.user_id, p.category_id, p.title, LEFT(p.content, 600) AS content, CHAR_LENGTH(p.content) AS content_length,
            p.image, p.status, p.created_at, p.published_at, u.full_name AS author,
            u.username AS author_username, c.category_name,
            (SELECT COUNT(*) FROM comments cm WHERE cm.post_id = p.post_id) AS comment_count,
            (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.post_id) AS like_count
     FROM posts p JOIN users u ON u.user_id = p.user_id
     LEFT JOIN categories c ON c.category_id = p.category_id
     WHERE p.user_id = ? AND p.status = 'Published'
     ORDER BY p.published_at DESC, p.post_id DESC LIMIT 30`,
    [author.user_id]
  );
  res.json({ author, posts });
});

const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { toId } = require('../utils/validate');

// POST /api/follows { type: 'author' | 'category', id }  -> toggles
exports.toggleFollow = asyncHandler(async (req, res) => {
  const { type } = req.body;
  const id = toId(req.body.id);
  if (!['author', 'category'].includes(type) || !id) throw new HttpError(400, 'Choose an author or a category to follow');
  if (type === 'author' && id === req.user.user_id) throw new HttpError(400, 'You cannot follow yourself');

  const [target] = type === 'author'
    ? await pool.query('SELECT user_id FROM users WHERE user_id = ? AND is_blocked = 0', [id])
    : await pool.query('SELECT category_id FROM categories WHERE category_id = ?', [id]);
  if (!target.length) throw new HttpError(404, `${type === 'author' ? 'Author' : 'Category'} not found`);

  const [del] = await pool.query('DELETE FROM follows WHERE user_id = ? AND target_type = ? AND target_id = ?', [req.user.user_id, type, id]);
  const following = del.affectedRows === 0;
  if (following) await pool.query('INSERT INTO follows (user_id, target_type, target_id) VALUES (?,?,?)', [req.user.user_id, type, id]);
  res.json({ following });
});

// GET /api/follows/mine
exports.myFollows = asyncHandler(async (req, res) => {
  const [authors] = await pool.query(
    `SELECT u.user_id AS id, u.full_name AS name, u.username FROM follows f JOIN users u ON u.user_id = f.target_id
     WHERE f.user_id = ? AND f.target_type = 'author' ORDER BY u.full_name`, [req.user.user_id]);
  const [categories] = await pool.query(
    `SELECT c.category_id AS id, c.category_name AS name FROM follows f JOIN categories c ON c.category_id = f.target_id
     WHERE f.user_id = ? AND f.target_type = 'category' ORDER BY c.category_name`, [req.user.user_id]);
  res.json({ authors, categories });
});

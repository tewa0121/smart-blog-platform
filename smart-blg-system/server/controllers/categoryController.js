const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { str, toId } = require('../utils/validate');

exports.getCategories = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT c.category_id, c.category_name,
            (SELECT COUNT(*) FROM posts p WHERE p.category_id = c.category_id AND p.status = 'Published') AS post_count
     FROM categories c ORDER BY c.category_name`
  );
  res.json(rows);
});

exports.createCategory = asyncHandler(async (req, res) => {
  const name = str(req.body.category_name, 80);
  if (!name) throw new HttpError(400, 'Category name is required');
  const [dup] = await pool.query('SELECT category_id FROM categories WHERE category_name = ?', [name]);
  if (dup.length) throw new HttpError(409, 'Category already exists');
  const [r] = await pool.query('INSERT INTO categories (category_name) VALUES (?)', [name]);
  res.status(201).json({ category_id: r.insertId, category_name: name });
});

exports.updateCategory = asyncHandler(async (req, res) => {
  const name = str(req.body.category_name, 80);
  if (!name) throw new HttpError(400, 'Category name is required');
  const id = toId(req.params.id);
  const [dup] = await pool.query('SELECT category_id FROM categories WHERE category_name = ? AND category_id <> ?', [name, id]);
  if (dup.length) throw new HttpError(409, 'Category already exists');
  const [r] = await pool.query('UPDATE categories SET category_name = ? WHERE category_id = ?', [name, id]);
  if (!r.affectedRows) throw new HttpError(404, 'Category not found');
  res.json({ message: 'Category updated' });
});

exports.deleteCategory = asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM categories WHERE category_id = ?', [toId(req.params.id)]);
  if (!r.affectedRows) throw new HttpError(404, 'Category not found');
  res.json({ message: 'Category deleted' });
});

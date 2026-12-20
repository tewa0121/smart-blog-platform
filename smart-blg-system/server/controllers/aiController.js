const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const assistant = require('../utils/writingAssistant');

const MAX = 100000;
const text = (v) => (typeof v === 'string' ? v.slice(0, MAX) : '');

// POST /api/ai/grammar  { text }
exports.checkGrammar = asyncHandler(async (req, res) => {
  const t = text(req.body.text);
  if (!t.trim()) throw new HttpError(400, 'Text is required');
  res.json(assistant.checkGrammar(t));
});

// POST /api/ai/suggest  { title, content }
exports.suggest = asyncHandler(async (req, res) => {
  const content = text(req.body.content);
  if (!content.trim()) throw new HttpError(400, 'Content is required');
  const [cats] = await pool.query('SELECT category_id, category_name FROM categories');
  const result = assistant.suggest({ title: text(req.body.title), content }, cats.map((c) => c.category_name));
  const { suggestedCategoryName, ...rest } = result;
  res.json({ ...rest, suggestedCategory: cats.find((c) => c.category_name === suggestedCategoryName) || null });
});

const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { toId, str } = require('../utils/validate');
const { createNotification } = require('./notificationController');
const { commentsEnabled } = require('./settingsController');
const { requireEmailVerification } = require('../config/env');

const FIELDS = `c.comment_id, c.parent_id, c.comment_text, c.created_at, c.edited_at, c.user_id, u.full_name`;

// GET /api/comments/post/:postId?page=&limit=
// Top-level comments are paginated (newest first); their replies come nested (oldest first).
exports.getComments = asyncHandler(async (req, res) => {
  const postId = toId(req.params.postId);
  const [[post]] = await pool.query('SELECT user_id, status FROM posts WHERE post_id = ?', [postId]);
  if (!post) throw new HttpError(404, 'Post not found');
  if (post.status !== 'Published') {
    const u = req.user;
    if (!u || (u.user_id !== post.user_id && !['Admin', 'Editor'].includes(u.role)))
      throw new HttpError(403, 'This post is not published');
  }

  const limit = Math.min(Math.max(Math.floor(Number(req.query.limit)) || 10, 1), 50);
  const page = Math.min(Math.max(Math.floor(Number(req.query.page)) || 1, 1), 100000);
  const [top] = await pool.query(
    `SELECT ${FIELDS} FROM comments c JOIN users u ON c.user_id = u.user_id
     WHERE c.post_id = ? AND c.parent_id IS NULL
     ORDER BY c.created_at DESC, c.comment_id DESC LIMIT ? OFFSET ?`,
    [postId, limit, (page - 1) * limit]
  );
  let replies = [];
  if (top.length) {
    [replies] = await pool.query(
      `SELECT ${FIELDS} FROM comments c JOIN users u ON c.user_id = u.user_id
       WHERE c.parent_id IN (?) ORDER BY c.created_at ASC, c.comment_id ASC`,
      [top.map((t) => t.comment_id)]
    );
  }
  const [[{ topTotal }]] = await pool.query(
    'SELECT COUNT(*) AS topTotal FROM comments WHERE post_id = ? AND parent_id IS NULL', [postId]);
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM comments WHERE post_id = ?', [postId]);

  res.json({
    comments: top.map((t) => ({ ...t, replies: replies.filter((r) => r.parent_id === t.comment_id) })),
    total,
    page,
    pages: Math.ceil(topTotal / limit),
  });
});

exports.getMyComments = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT c.comment_id, c.comment_text, c.created_at, c.post_id, p.title AS post_title
     FROM comments c JOIN posts p ON c.post_id = p.post_id
     WHERE c.user_id = ? ORDER BY c.created_at DESC`,
    [req.user.user_id]
  );
  res.json(rows);
});

function cleanText(v) {
  const text = str(v, 2001);
  if (!text) throw new HttpError(400, 'Comment cannot be empty');
  if (text.length > 2000) throw new HttpError(400, 'Comment is too long (max 2000 characters)');
  return text;
}

// POST /api/comments/post/:postId  { comment_text, parent_id? }
exports.addComment = asyncHandler(async (req, res) => {
  if (!(await commentsEnabled())) throw new HttpError(403, 'Comments are turned off by the administrator');
  if (requireEmailVerification && !req.user.email_verified)
    throw new HttpError(403, 'Please verify your e-mail address before commenting');
  const text = cleanText(req.body.comment_text);

  const [[post]] = await pool.query(
    "SELECT post_id, user_id, title FROM posts WHERE post_id = ? AND status = 'Published'",
    [toId(req.params.postId)]
  );
  if (!post) throw new HttpError(404, 'Published post not found');

  // Replies are one level deep: a reply to a reply is attached to the top-level comment.
  let parentId = null;
  let parentAuthor = null;
  if (req.body.parent_id) {
    const [[parent]] = await pool.query(
      'SELECT comment_id, parent_id, user_id FROM comments WHERE comment_id = ? AND post_id = ?',
      [toId(req.body.parent_id), post.post_id]
    );
    if (!parent) throw new HttpError(404, 'The comment you reply to was not found');
    parentId = parent.parent_id || parent.comment_id;
    parentAuthor = parent.user_id;
  }

  const [r] = await pool.query('INSERT INTO comments (post_id, user_id, comment_text, parent_id) VALUES (?,?,?,?)', [
    post.post_id, req.user.user_id, text, parentId,
  ]);
  const link = `/posts/${post.post_id}`;
  if (post.user_id !== req.user.user_id)
    await createNotification(post.user_id, `${req.user.full_name} commented on "${post.title}"`, link);
  if (parentAuthor && parentAuthor !== req.user.user_id && parentAuthor !== post.user_id)
    await createNotification(parentAuthor, `${req.user.full_name} replied to your comment on "${post.title}"`, link);
  res.status(201).json({ comment_id: r.insertId, message: 'Comment added' });
});

// PUT /api/comments/:id  { comment_text }   (own comments only)
exports.updateComment = asyncHandler(async (req, res) => {
  const text = cleanText(req.body.comment_text);
  const [[c]] = await pool.query('SELECT user_id FROM comments WHERE comment_id = ?', [toId(req.params.id)]);
  if (!c) throw new HttpError(404, 'Comment not found');
  if (c.user_id !== req.user.user_id) throw new HttpError(403, 'You can only edit your own comments');
  await pool.query('UPDATE comments SET comment_text = ?, edited_at = NOW() WHERE comment_id = ?', [text, req.params.id]);
  res.json({ message: 'Comment updated' });
});

exports.deleteComment = asyncHandler(async (req, res) => {
  const [[c]] = await pool.query('SELECT user_id FROM comments WHERE comment_id = ?', [toId(req.params.id)]);
  if (!c) throw new HttpError(404, 'Comment not found');
  if (c.user_id !== req.user.user_id && !['Admin', 'Editor'].includes(req.user.role))
    throw new HttpError(403, 'You cannot delete this comment');
  await pool.query('DELETE FROM comments WHERE comment_id = ?', [req.params.id]);
  res.json({ message: 'Comment deleted' });
});

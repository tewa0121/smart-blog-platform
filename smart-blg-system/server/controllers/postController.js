const { pool } = require('../config/db');
const fs = require('fs');
const path = require('path');
const asyncHandler = require('../utils/asyncHandler');
const { createNotification, notifyRoles } = require('./notificationController');
const { isValidPostTitle, isValidPostContent } = require('../utils/validators');

const ALL = ['Draft', 'Pending', 'Approved', 'Rejected', 'Published'];
const allowed = {
  Admin: ALL,
  Editor: ALL,
  Author: ['Draft', 'Pending', 'Published'],
  Contributor: ['Draft', 'Pending'],
};

// List queries fetch only an excerpt, never the complete LONGTEXT body.
const BASE = `SELECT p.post_id, p.user_id, p.category_id, p.title,
  LEFT(p.content, 600) AS content, CHAR_LENGTH(p.content) AS content_length, p.image, p.status, p.reviewer_note,
  p.created_at, p.updated_at, p.published_at, u.full_name AS author, u.username AS author_username, c.category_name,
  (SELECT COUNT(*) FROM comments cm WHERE cm.post_id = p.post_id) AS comment_count,
  (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.post_id) AS like_count
  FROM posts p JOIN users u ON p.user_id = u.user_id
  LEFT JOIN categories c ON p.category_id = c.category_id`;
const DETAIL = `SELECT p.post_id, p.user_id, p.category_id, p.title, p.content,
  p.image, p.status, p.reviewer_note, p.created_at, p.updated_at, p.published_at,
  u.full_name AS author, u.username AS author_username, c.category_name,
  (SELECT COUNT(*) FROM comments cm WHERE cm.post_id = p.post_id) AS comment_count,
  (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.post_id) AS like_count
  FROM posts p JOIN users u ON p.user_id = u.user_id
  LEFT JOIN categories c ON p.category_id = c.category_id`;

async function notifyStatusChange(post, status, actor) {
  if (status === 'Pending')
    await notifyRoles(['Editor', 'Admin'], `New post waiting for review: "${post.title}"`, actor.user_id);
  if (status === 'Published')
    await notifyRoles(['Subscriber'], `New post published: "${post.title}"`, actor.user_id);
}

function removeLocalUpload(imagePath) {
  if (!imagePath || !imagePath.startsWith('/uploads/')) return;
  const filename = path.basename(imagePath);
  fs.promises.unlink(path.join(__dirname, '..', 'uploads', filename)).catch(() => {});
}

function validId(value) {
  return Number.isInteger(Number(value)) && Number(value) > 0;
}

exports.getPublished = asyncHandler(async (req, res) => {
  const search = String(req.query.search || '').trim().slice(0, 120);
  const category = req.query.category;
  const page = Math.max(1, Math.min(100000, Number.parseInt(req.query.page, 10) || 1));
  const limit = Math.max(1, Math.min(30, Number.parseInt(req.query.limit, 10) || 9));
  const where = ["p.status = 'Published'"];
  const params = [];
  if (search) {
    where.push('(p.title LIKE ? OR p.content LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  if (category && validId(category)) {
    where.push('p.category_id = ?');
    params.push(Number(category));
  }
  const clause = where.join(' AND ');
  const [rows] = await pool.query(
    `${BASE} WHERE ${clause} ORDER BY p.published_at DESC, p.post_id DESC LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit]
  );
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM posts p WHERE ${clause}`, params);
  res.json({ posts: rows, total, page, pages: Math.ceil(total / limit) });
});

exports.getMyPosts = asyncHandler(async (req, res) => {
  const params = [req.user.user_id];
  let sql = `${BASE} WHERE p.user_id = ?`;
  if (req.query.status && ALL.includes(req.query.status)) {
    sql += ' AND p.status = ?';
    params.push(req.query.status);
  }
  const [rows] = await pool.query(sql + ' ORDER BY p.updated_at DESC LIMIT 200', params);
  res.json(rows);
});

exports.getAllForManagement = asyncHandler(async (req, res) => {
  const where = ['1=1'];
  const params = [];
  if (req.query.status && ALL.includes(req.query.status)) {
    where.push('p.status = ?');
    params.push(req.query.status);
  }
  const search = String(req.query.search || '').trim().slice(0, 120);
  if (search) {
    where.push('(p.title LIKE ? OR u.full_name LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  const [rows] = await pool.query(
    `${BASE} WHERE ${where.join(' AND ')} ORDER BY p.updated_at DESC LIMIT 500`,
    params
  );
  res.json(rows);
});

exports.getPost = asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ message: 'Invalid post identifier.' });
  const [rows] = await pool.query(`${DETAIL} WHERE p.post_id = ?`, [req.params.id]);
  if (!rows.length) return res.status(404).json({ message: 'Post not found.' });
  const post = rows[0];
  if (post.status !== 'Published') {
    const user = req.user;
    const allowedToView = user && (user.user_id === post.user_id || ['Admin', 'Editor'].includes(user.role));
    if (!allowedToView) return res.status(404).json({ message: 'Post not found.' });
  }
  if (req.user) {
    const [[liked]] = await pool.query('SELECT post_id FROM post_likes WHERE post_id = ? AND user_id = ?', [post.post_id, req.user.user_id]);
    const [[bookmarked]] = await pool.query('SELECT post_id FROM bookmarks WHERE post_id = ? AND user_id = ?', [post.post_id, req.user.user_id]);
    post.is_liked = Boolean(liked);
    post.is_bookmarked = Boolean(bookmarked);
  } else {
    post.is_liked = false;
    post.is_bookmarked = false;
  }
  if (post.status === 'Published' && post.category_id) {
    const [related] = await pool.query(
      `${BASE} WHERE p.status = 'Published' AND p.category_id = ? AND p.post_id <> ?
       ORDER BY p.published_at DESC, p.post_id DESC LIMIT 3`,
      [post.category_id, post.post_id]
    );
    post.related_posts = related;
  } else {
    post.related_posts = [];
  }
  res.json(post);
});

exports.createPost = asyncHandler(async (req, res) => {
  const title = String(req.body.title || '').trim();
  const content = String(req.body.content || '').trim();
  const status = req.body.status || 'Draft';
  if (!isValidPostTitle(title)) return res.status(400).json({ message: 'Title is required and must be 255 characters or fewer.' });
  if (!isValidPostContent(content)) return res.status(400).json({ message: 'Article content is required and must be 100,000 characters or fewer.' });
  if (!allowed[req.user.role]?.includes(status))
    return res.status(403).json({ message: `${req.user.role} cannot set status "${status}".` });

  const image = req.file ? `/uploads/${req.file.filename}` : null;
  const [result] = await pool.query(
    `INSERT INTO posts (user_id, category_id, title, content, image, status, published_at)
     VALUES (?,?,?,?,?,?,IF(? = 'Published', CURRENT_TIMESTAMP, NULL))`,
    [req.user.user_id, req.body.category_id || null, title, content, image, status, status]
  );
  if (status === 'Pending' || status === 'Published') await notifyStatusChange({ title }, status, req.user);
  res.status(201).json({ post_id: result.insertId, status, message: 'Post created.' });
});

exports.updatePost = asyncHandler(async (req, res) => {
  const [[post]] = await pool.query('SELECT * FROM posts WHERE post_id = ?', [req.params.id]);
  if (!post) return res.status(404).json({ message: 'Post not found.' });

  const isOwner = post.user_id === req.user.user_id;
  const isStaff = ['Admin', 'Editor'].includes(req.user.role);
  if (!isOwner && !isStaff) return res.status(403).json({ message: 'You can only edit your own posts.' });
  if (req.user.role === 'Contributor' && !['Draft', 'Pending', 'Rejected'].includes(post.status))
    return res.status(403).json({ message: 'This post is locked. Ask an editor to change it.' });

  const title = req.body.title === undefined ? post.title : String(req.body.title).trim();
  const content = req.body.content === undefined ? post.content : String(req.body.content).trim();
  const status = req.body.status || post.status;
  if (!isValidPostTitle(title) || !isValidPostContent(content))
    return res.status(400).json({ message: 'A valid title (maximum 255 characters) and article content (maximum 100,000 characters) are required.' });
  if (status !== post.status && !allowed[req.user.role]?.includes(status))
    return res.status(403).json({ message: `${req.user.role} cannot set status "${status}".` });

  const image = req.file ? `/uploads/${req.file.filename}` : post.image;
  const category = req.body.category_id !== undefined ? req.body.category_id || null : post.category_id;
  const newlyPublished = status === 'Published' && post.status !== 'Published';
  await pool.query(
    `UPDATE posts SET title = ?, content = ?, category_id = ?, image = ?, status = ?,
     published_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE published_at END
     WHERE post_id = ?`,
    [title, content, category, image, status, newlyPublished ? 1 : 0, post.post_id]
  );

  if (status === 'Pending' && post.status !== 'Pending') await notifyStatusChange({ title }, status, req.user);
  if (newlyPublished) await notifyStatusChange({ title }, 'Published', req.user);
  if (req.file && post.image && post.image !== image) removeLocalUpload(post.image);
  if (!isOwner) await createNotification(post.user_id, `Your post "${title}" was edited by ${req.user.full_name}`);
  res.json({ message: 'Post updated.', status });
});

exports.reviewPost = asyncHandler(async (req, res) => {
  const { action } = req.body;
  const note = String(req.body.note || '').trim();
  const map = { approve: 'Approved', reject: 'Rejected', publish: 'Published' };
  if (!map[action]) return res.status(400).json({ message: 'Action must be approve, reject or publish.' });
  if (action === 'reject' && !note) return res.status(400).json({ message: 'Please give a reason for rejection.' });

  const connection = await pool.getConnection();
  let post;
  let nextStatus;
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query('SELECT * FROM posts WHERE post_id = ? FOR UPDATE', [req.params.id]);
    post = rows[0];
    if (!post) {
      await connection.rollback();
      return res.status(404).json({ message: 'Post not found.' });
    }
    if (post.status === 'Draft') {
      await connection.rollback();
      return res.status(400).json({ message: 'Draft posts have not been submitted.' });
    }
    if (post.status === 'Published') {
      await connection.rollback();
      return res.status(409).json({ message: 'This post is already published.' });
    }
    if (action === 'approve' && post.status === 'Approved') {
      await connection.rollback();
      return res.status(409).json({ message: 'This post is already approved.' });
    }
    if (action === 'reject' && post.status === 'Rejected') {
      await connection.rollback();
      return res.status(409).json({ message: 'This post is already rejected.' });
    }

    nextStatus = map[action];
    await connection.query(
      `UPDATE posts SET status = ?, reviewer_note = ?,
       published_at = CASE WHEN ? = 'Published' THEN CURRENT_TIMESTAMP ELSE published_at END
       WHERE post_id = ?`,
      [nextStatus, action === 'reject' ? note : null, nextStatus, post.post_id]
    );
    const message = {
      approve: `Your post "${post.title}" was approved.`,
      reject: `Your post "${post.title}" was rejected: ${note}`,
      publish: `Your post "${post.title}" is now published.`,
    }[action];
    await connection.query('INSERT INTO notifications (user_id, message) VALUES (?,?)', [post.user_id, message]);
    if (action === 'publish') {
      await connection.query(
        `INSERT INTO notifications (user_id, message)
         SELECT u.user_id, ? FROM users u JOIN roles r ON u.role_id = r.role_id
         WHERE r.role_name = 'Subscriber' AND u.user_id <> ? AND u.is_blocked = 0`,
        [`New post published: "${post.title}"`, req.user.user_id]
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  res.json({ message: `Post ${nextStatus.toLowerCase()}.`, status: nextStatus });
});

exports.deletePost = asyncHandler(async (req, res) => {
  const [[post]] = await pool.query('SELECT user_id, image FROM posts WHERE post_id = ?', [req.params.id]);
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  if (post.user_id !== req.user.user_id && req.user.role !== 'Admin')
    return res.status(403).json({ message: 'You cannot delete this post.' });
  await pool.query('DELETE FROM posts WHERE post_id = ?', [req.params.id]);
  removeLocalUpload(post.image);
  res.json({ message: 'Post deleted.' });
});

exports.toggleLike = asyncHandler(async (req, res) => {
  const connection = await pool.getConnection();
  let liked;
  let count;
  try {
    await connection.beginTransaction();
    const [posts] = await connection.query("SELECT post_id FROM posts WHERE post_id = ? AND status = 'Published' FOR UPDATE", [req.params.id]);
    if (!posts.length) {
      await connection.rollback();
      return res.status(404).json({ message: 'Published post not found.' });
    }
    const postId = posts[0].post_id;
    const [existing] = await connection.query('SELECT post_id FROM post_likes WHERE post_id = ? AND user_id = ? FOR UPDATE', [postId, req.user.user_id]);
    liked = !existing.length;
    if (liked) await connection.query('INSERT INTO post_likes (post_id, user_id) VALUES (?,?)', [postId, req.user.user_id]);
    else await connection.query('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?', [postId, req.user.user_id]);
    const [[total]] = await connection.query('SELECT COUNT(*) AS count FROM post_likes WHERE post_id = ?', [postId]);
    count = total.count;
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  res.json({ liked, like_count: count });
});

exports.toggleBookmark = asyncHandler(async (req, res) => {
  const connection = await pool.getConnection();
  let bookmarked;
  try {
    await connection.beginTransaction();
    const [posts] = await connection.query("SELECT post_id FROM posts WHERE post_id = ? AND status = 'Published' FOR UPDATE", [req.params.id]);
    if (!posts.length) {
      await connection.rollback();
      return res.status(404).json({ message: 'Published post not found.' });
    }
    const postId = posts[0].post_id;
    const [existing] = await connection.query('SELECT post_id FROM bookmarks WHERE post_id = ? AND user_id = ? FOR UPDATE', [postId, req.user.user_id]);
    bookmarked = !existing.length;
    if (bookmarked) await connection.query('INSERT INTO bookmarks (post_id, user_id) VALUES (?,?)', [postId, req.user.user_id]);
    else await connection.query('DELETE FROM bookmarks WHERE post_id = ? AND user_id = ?', [postId, req.user.user_id]);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  res.json({ bookmarked });
});

exports.getMyBookmarks = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `${BASE} JOIN bookmarks b ON b.post_id = p.post_id
     WHERE b.user_id = ? AND p.status = 'Published' ORDER BY b.created_at DESC LIMIT 200`,
    [req.user.user_id]
  );
  res.json(rows);
});

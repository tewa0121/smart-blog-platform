const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const storage = require('../utils/storage');
const { str, toId, likeTerm } = require('../utils/validate');
const { makeExcerpt, countWords, readingTime, parseTags } = require('../utils/text');
const { createNotification, notifyRoles, notifyFollowers } = require('./notificationController');

const ALL = ['Draft', 'Pending', 'Approved', 'Rejected', 'Published'];
// Which statuses each role may set
const allowed = {
  Admin: ALL,
  Editor: ALL,
  Author: ['Draft', 'Pending', 'Published'],
  Contributor: ['Draft', 'Pending'], // cannot publish directly
};

const DATE = 'COALESCE(p.published_at, p.created_at)';

// Lists never load the full text: only the stored excerpt.
const LIST_COLS = `p.post_id, p.user_id, p.category_id, p.title, p.excerpt, p.image, p.status, p.reviewer_note,
  p.created_at, p.updated_at, p.published_at, p.word_count, p.views, p.is_featured,
  u.full_name AS author, u.username AS author_username, c.category_name,
  (SELECT COUNT(*) FROM comments cm WHERE cm.post_id = p.post_id) AS comment_count,
  (SELECT COUNT(*) FROM post_likes l WHERE l.post_id = p.post_id) AS like_count`;
const FROM = `FROM posts p JOIN users u ON p.user_id = u.user_id
  LEFT JOIN categories c ON p.category_id = c.category_id`;
const LIST = `SELECT ${LIST_COLS} ${FROM}`;

// Adds tags, reading time and (for a logged-in viewer) liked / bookmarked flags.
async function decorate(rows, user) {
  if (!rows.length) return rows;
  const ids = rows.map((r) => r.post_id);
  const [tagRows] = await pool.query(
    `SELECT pt.post_id, t.tag_name, t.slug FROM post_tags pt JOIN tags t ON t.tag_id = pt.tag_id
     WHERE pt.post_id IN (?) ORDER BY t.tag_name`,
    [ids]
  );
  let liked = new Set();
  let saved = new Set();
  if (user) {
    const [l] = await pool.query('SELECT post_id FROM post_likes WHERE user_id = ? AND post_id IN (?)', [user.user_id, ids]);
    const [b] = await pool.query('SELECT post_id FROM bookmarks WHERE user_id = ? AND post_id IN (?)', [user.user_id, ids]);
    liked = new Set(l.map((x) => x.post_id));
    saved = new Set(b.map((x) => x.post_id));
  }
  return rows.map((r) => ({
    ...r,
    excerpt: r.excerpt || '',
    reading_time: readingTime(r.word_count),
    tags: tagRows.filter((t) => t.post_id === r.post_id).map(({ tag_name, slug }) => ({ tag_name, slug })),
    liked: liked.has(r.post_id),
    bookmarked: saved.has(r.post_id),
  }));
}

async function replaceTags(postId, tags) {
  await pool.query('DELETE FROM post_tags WHERE post_id = ?', [postId]);
  if (!tags.length) return;
  for (const t of tags) await pool.query('INSERT IGNORE INTO tags (tag_name, slug) VALUES (?, ?)', [t.name, t.slug]);
  const [ids] = await pool.query('SELECT tag_id FROM tags WHERE slug IN (?)', [tags.map((t) => t.slug)]);
  for (const { tag_id } of ids) await pool.query('INSERT IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)', [postId, tag_id]);
}

// Called when a post becomes Pending or is published for the FIRST time.
// Re-publishing an already published post never notifies anybody again.
async function notifyStatusChange(post, status, actor, firstPublish) {
  if (status === 'Pending')
    await notifyRoles(['Editor', 'Admin'], `New post waiting for review: "${post.title}"`, actor.user_id, `/dashboard/review/${post.post_id}`);
  if (status === 'Published' && firstPublish)
    await notifyFollowers(
      post.user_id,
      post.category_id,
      `New post from ${post.author_name || 'an author you follow'}: "${post.title}"`,
      `/posts/${post.post_id}`,
      post.user_id
    );
}

async function loadPage(req, where, params, order, orderParams = []) {
  const lim = Math.min(Math.max(Math.floor(Number(req.query.limit)) || 9, 1), 50);
  const pg = Math.min(Math.max(Math.floor(Number(req.query.page)) || 1, 1), 100000);
  const [rows] = await pool.query(
    `${LIST} WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ? OFFSET ?`,
    [...params, ...orderParams, lim, (pg - 1) * lim]
  );
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total ${FROM} WHERE ${where.join(' AND ')}`, params);
  return { posts: await decorate(rows, req.user), total, page: pg, pages: Math.ceil(total / lim) };
}

// GET /api/posts?search=&category=&tag=&author=&sort=latest|popular&page=&limit=   (public, Published only)
exports.getPublished = asyncHandler(async (req, res) => {
  const search = str(req.query.search, 100);
  const where = ["p.status = 'Published'"];
  const params = [];
  let order = `${DATE} DESC, p.post_id DESC`;
  let orderParams = [];

  if (toId(req.query.category)) { where.push('p.category_id = ?'); params.push(toId(req.query.category)); }
  if (toId(req.query.author)) { where.push('p.user_id = ?'); params.push(toId(req.query.author)); }
  if (req.query.tag) {
    where.push('EXISTS (SELECT 1 FROM post_tags pt JOIN tags t ON t.tag_id = pt.tag_id WHERE pt.post_id = p.post_id AND t.slug = ?)');
    params.push(str(req.query.tag, 40));
  }
  const tagMatch = 'EXISTS (SELECT 1 FROM post_tags pt JOIN tags t ON t.tag_id = pt.tag_id WHERE pt.post_id = p.post_id AND t.tag_name LIKE ?)';
  if (search) {
    const like = likeTerm(search);
    where.push(`(p.title LIKE ? OR p.content LIKE ? OR ${tagMatch})`);
    params.push(like, like, like);
    // Best matches first: title (3), tag (2), excerpt (1), then newest
    order = `((p.title LIKE ?) * 3 + (${tagMatch}) * 2 + (p.excerpt LIKE ?)) DESC, ${order}`;
    orderParams = [like, like, like];
  }
  if (req.query.sort === 'popular') {
    order = `((SELECT COUNT(*) FROM post_likes l WHERE l.post_id = p.post_id) * 3
            + (SELECT COUNT(*) FROM comments cm WHERE cm.post_id = p.post_id) * 2 + p.views * 0.1) DESC, ${DATE} DESC`;
    orderParams = [];
  }
  res.json(await loadPage(req, where, params, order, orderParams));
});

// GET /api/posts/featured   Editors' picks, or the most popular recent posts
exports.getFeatured = asyncHandler(async (req, res) => {
  let [rows] = await pool.query(
    `${LIST} WHERE p.status = 'Published' AND p.is_featured = 1 ORDER BY ${DATE} DESC LIMIT 3`
  );
  if (!rows.length) {
    [rows] = await pool.query(
      `${LIST} WHERE p.status = 'Published'
       ORDER BY ((SELECT COUNT(*) FROM post_likes l WHERE l.post_id = p.post_id) * 3 + p.views * 0.1) DESC, ${DATE} DESC LIMIT 1`
    );
  }
  res.json(await decorate(rows, req.user));
});

// GET /api/posts/feed   posts from the authors and categories the reader follows
exports.getFeed = asyncHandler(async (req, res) => {
  const uid = req.user.user_id;
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM follows WHERE user_id = ?', [uid]);
  const where = ["p.status = 'Published'"];
  const params = [];
  if (n > 0) {
    where.push(`(p.user_id IN (SELECT target_id FROM follows WHERE user_id = ? AND target_type = 'author')
              OR p.category_id IN (SELECT target_id FROM follows WHERE user_id = ? AND target_type = 'category'))`);
    params.push(uid, uid);
  }
  const data = await loadPage(req, where, params, `${DATE} DESC, p.post_id DESC`);
  res.json({ ...data, personalized: n > 0 });
});

// GET /api/posts/bookmarks
exports.getBookmarks = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `${LIST} JOIN bookmarks b ON b.post_id = p.post_id
     WHERE b.user_id = ? AND p.status = 'Published' ORDER BY b.created_at DESC`,
    [req.user.user_id]
  );
  res.json(await decorate(rows, req.user));
});

// GET /api/posts/mine?status=
exports.getMyPosts = asyncHandler(async (req, res) => {
  const params = [req.user.user_id];
  let sql = `${LIST} WHERE p.user_id = ?`;
  if (ALL.includes(req.query.status)) {
    sql += ' AND p.status = ?';
    params.push(req.query.status);
  }
  const [rows] = await pool.query(sql + ' ORDER BY p.updated_at DESC', params);
  res.json(await decorate(rows, req.user));
});

// GET /api/posts/manage/all?status=&search=   (Admin, Editor)
exports.getAllForManagement = asyncHandler(async (req, res) => {
  const where = ['1=1'];
  const params = [];
  if (ALL.includes(req.query.status)) {
    where.push('p.status = ?');
    params.push(req.query.status);
  }
  if (req.query.search) {
    where.push('(p.title LIKE ? OR u.full_name LIKE ?)');
    params.push(likeTerm(str(req.query.search, 100)), likeTerm(str(req.query.search, 100)));
  }
  const [rows] = await pool.query(`${LIST} WHERE ${where.join(' AND ')} ORDER BY p.updated_at DESC`, params);
  res.json(await decorate(rows, req.user));
});

// GET /api/posts/:id
exports.getPost = asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  if (!id) throw new HttpError(404, 'Post not found');
  const [rows] = await pool.query(
    `SELECT ${LIST_COLS}, p.content, u.bio AS author_bio ${FROM} WHERE p.post_id = ?`,
    [id]
  );
  if (!rows.length) throw new HttpError(404, 'Post not found');
  const post = rows[0];
  if (post.status !== 'Published') {
    const u = req.user;
    const ok = u && (u.user_id === post.user_id || ['Admin', 'Editor'].includes(u.role));
    if (!ok) throw new HttpError(403, 'This post is not published');
  }
  const [decorated] = await decorate([post], req.user);
  res.json(decorated);
});

// GET /api/posts/:id/related
exports.getRelated = asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  const [[post]] = await pool.query('SELECT category_id FROM posts WHERE post_id = ?', [id]);
  if (!post) throw new HttpError(404, 'Post not found');
  const [rows] = await pool.query(
    `SELECT ${LIST_COLS},
       ((p.category_id = ?) * 2 + (SELECT COUNT(*) FROM post_tags a JOIN post_tags b ON a.tag_id = b.tag_id
                                  WHERE a.post_id = p.post_id AND b.post_id = ?)) AS score
     ${FROM} WHERE p.status = 'Published' AND p.post_id <> ?
     HAVING score > 0 ORDER BY score DESC, ${DATE} DESC LIMIT 3`,
    [post.category_id || 0, id, id]
  );
  res.json(await decorate(rows, req.user));
});

// POST /api/posts/:id/view   counted once per visitor per post every 30 minutes
const seen = new Map();
exports.countView = asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  const key = `${req.ip}:${id}`;
  const now = Date.now();
  if (seen.size > 5000) for (const [k, t] of seen) if (now - t > 30 * 60 * 1000) seen.delete(k);
  if (!seen.has(key) || now - seen.get(key) > 30 * 60 * 1000) {
    seen.set(key, now);
    await pool.query("UPDATE posts SET views = views + 1 WHERE post_id = ? AND status = 'Published'", [id]);
  }
  res.json({ ok: true });
});

const toggle = (table) =>
  asyncHandler(async (req, res) => {
    const id = toId(req.params.id);
    const [[post]] = await pool.query("SELECT post_id FROM posts WHERE post_id = ? AND status = 'Published'", [id]);
    if (!post) throw new HttpError(404, 'Published post not found');
    const [del] = await pool.query(`DELETE FROM ${table} WHERE post_id = ? AND user_id = ?`, [id, req.user.user_id]);
    const on = del.affectedRows === 0;
    if (on) await pool.query(`INSERT IGNORE INTO ${table} (post_id, user_id) VALUES (?, ?)`, [id, req.user.user_id]);
    const [[{ count }]] = await pool.query('SELECT COUNT(*) AS count FROM post_likes WHERE post_id = ?', [id]);
    res.json({ active: on, like_count: count });
  });
exports.toggleLike = toggle('post_likes');
exports.toggleBookmark = toggle('bookmarks');

// PATCH /api/posts/:id/feature { featured }   (Admin, Editor)
exports.setFeatured = asyncHandler(async (req, res) => {
  const [[post]] = await pool.query('SELECT status FROM posts WHERE post_id = ?', [toId(req.params.id)]);
  if (!post) throw new HttpError(404, 'Post not found');
  if (post.status !== 'Published') throw new HttpError(400, 'Only published posts can be featured');
  const featured = req.body.featured ? 1 : 0;
  await pool.query('UPDATE posts SET is_featured = ? WHERE post_id = ?', [featured, req.params.id]);
  res.json({ message: featured ? 'Post featured' : 'Post un-featured', is_featured: featured });
});

// POST /api/posts/images   (image inside the article; returns its URL)
exports.uploadInlineImage = asyncHandler(async (req, res) => {
  if (!req.uploadedPath) throw new HttpError(400, 'Please choose an image');
  res.status(201).json({ url: req.uploadedPath });
});

async function validCategory(value) {
  if (value === undefined || value === null || value === '') return null;
  const id = toId(value);
  if (!id) throw new HttpError(400, 'Invalid category');
  const [rows] = await pool.query('SELECT category_id FROM categories WHERE category_id = ?', [id]);
  if (!rows.length) throw new HttpError(400, 'Category does not exist');
  return id;
}

function checkText(title, content) {
  if (!title || !content) throw new HttpError(400, 'Title and content are required');
  if (title.length > 255) throw new HttpError(400, 'Title is too long (max 255 characters)');
  if (content.length > 200000) throw new HttpError(400, 'Content is too long');
}

// POST /api/posts  (multipart/form-data: title, content, category_id, tags, status, image)
exports.createPost = asyncHandler(async (req, res) => {
  const title = str(req.body.title, 300);
  const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
  checkText(title, content);
  const status = req.body.status || 'Draft';
  if (!ALL.includes(status)) throw new HttpError(400, 'Unknown status');
  if (!allowed[req.user.role].includes(status))
    throw new HttpError(403, `${req.user.role} cannot set status "${status}"`);
  const category = await validCategory(req.body.category_id);

  const [r] = await pool.query(
    `INSERT INTO posts (user_id, category_id, title, content, excerpt, word_count, image, status, published_at)
     VALUES (?,?,?,?,?,?,?,?, IF(? = 'Published', NOW(), NULL))`,
    [req.user.user_id, category, title, content, makeExcerpt(content), countWords(content), req.uploadedPath || null, status, status]
  );
  await replaceTags(r.insertId, parseTags(req.body.tags));
  await notifyStatusChange(
    { post_id: r.insertId, title, user_id: req.user.user_id, category_id: category, author_name: req.user.full_name },
    status, req.user, status === 'Published'
  );
  res.status(201).json({ post_id: r.insertId, status, message: 'Post created' });
});

// PUT /api/posts/:id
exports.updatePost = asyncHandler(async (req, res) => {
  const [[post]] = await pool.query('SELECT * FROM posts WHERE post_id = ?', [toId(req.params.id)]);
  if (!post) throw new HttpError(404, 'Post not found');

  const isOwner = post.user_id === req.user.user_id;
  const isStaff = ['Admin', 'Editor'].includes(req.user.role);
  if (!isOwner && !isStaff) throw new HttpError(403, 'You can only edit your own posts');
  if (req.user.role === 'Contributor' && !['Draft', 'Pending', 'Rejected'].includes(post.status))
    throw new HttpError(403, 'This post is locked. Ask an editor to change it.');

  const status = req.body.status || post.status;
  if (!ALL.includes(status)) throw new HttpError(400, 'Unknown status');
  if (status !== post.status && !allowed[req.user.role].includes(status))
    throw new HttpError(403, `${req.user.role} cannot set status "${status}"`);

  const title = req.body.title !== undefined ? str(req.body.title, 300) : post.title;
  const content = req.body.content !== undefined ? String(req.body.content).trim() : post.content;
  checkText(title, content);
  const category = req.body.category_id !== undefined ? await validCategory(req.body.category_id) : post.category_id;

  let image = post.image;
  if (req.uploadedPath) image = req.uploadedPath;
  else if (req.body.remove_image === 'true') image = null;

  await pool.query(
    `UPDATE posts SET title = ?, content = ?, excerpt = ?, word_count = ?, category_id = ?, image = ?, status = ?,
       published_at = IF(? = 'Published', COALESCE(published_at, NOW()), published_at)
     WHERE post_id = ?`,
    [title, content, makeExcerpt(content), countWords(content), category, image, status, status, post.post_id]
  );
  if (image !== post.image) await storage.remove(post.image);
  if (req.body.tags !== undefined) await replaceTags(post.post_id, parseTags(req.body.tags));

  const ctx = { post_id: post.post_id, title, user_id: post.user_id, category_id: category };
  if (status !== post.status) {
    const [[owner]] = await pool.query('SELECT full_name FROM users WHERE user_id = ?', [post.user_id]);
    await notifyStatusChange({ ...ctx, author_name: owner.full_name }, status, req.user, status === 'Published' && !post.published_at);
  }
  if (!isOwner)
    await createNotification(post.user_id, `Your post "${title}" was edited by ${req.user.full_name}`, `/dashboard/edit-post/${post.post_id}`);
  res.json({ message: 'Post updated', status });
});

// PATCH /api/posts/:id/review  { action: 'approve' | 'reject' | 'publish', note }
exports.reviewPost = asyncHandler(async (req, res) => {
  const { action } = req.body;
  const note = str(req.body.note, 500);
  const map = { approve: 'Approved', reject: 'Rejected', publish: 'Published' };
  if (!map[action]) throw new HttpError(400, 'Action must be approve, reject or publish');
  if (action === 'reject' && !note) throw new HttpError(400, 'Please give a reason for rejection');

  const [[post]] = await pool.query(
    `SELECT p.*, u.full_name AS author_name FROM posts p JOIN users u ON u.user_id = p.user_id WHERE p.post_id = ?`,
    [toId(req.params.id)]
  );
  if (!post) throw new HttpError(404, 'Post not found');
  if (post.status === 'Draft') throw new HttpError(400, 'Draft posts have not been submitted');

  await pool.query(
    `UPDATE posts SET status = ?, reviewer_note = ?,
       published_at = IF(? = 'Published', COALESCE(published_at, NOW()), published_at) WHERE post_id = ?`,
    [map[action], note || null, map[action], post.post_id]
  );

  const msg = {
    approve: `Your post "${post.title}" was approved`,
    reject: `Your post "${post.title}" was rejected: ${note}`,
    publish: `Your post "${post.title}" is now published`,
  }[action];
  await createNotification(post.user_id, msg, action === 'publish' ? `/posts/${post.post_id}` : `/dashboard/edit-post/${post.post_id}`);
  if (action === 'publish') await notifyStatusChange(post, 'Published', req.user, !post.published_at);

  res.json({ message: `Post ${map[action].toLowerCase()}`, status: map[action] });
});

// DELETE /api/posts/:id  (owner or Admin)
exports.deletePost = asyncHandler(async (req, res) => {
  const [[post]] = await pool.query('SELECT user_id, image, status FROM posts WHERE post_id = ?', [toId(req.params.id)]);
  if (!post) throw new HttpError(404, 'Post not found');
  if (post.user_id !== req.user.user_id && req.user.role !== 'Admin')
    throw new HttpError(403, 'You cannot delete this post');
  if (req.user.role === 'Contributor' && ['Approved', 'Published'].includes(post.status))
    throw new HttpError(403, 'This post is locked. Ask an editor to remove it.');
  await pool.query('DELETE FROM posts WHERE post_id = ?', [req.params.id]);
  await storage.remove(post.image);
  res.json({ message: 'Post deleted' });
});

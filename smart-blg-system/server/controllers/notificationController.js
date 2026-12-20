const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');

// Helpers used by other controllers
exports.createNotification = (userId, message, link = null) =>
  pool.query('INSERT INTO notifications (user_id, message, link) VALUES (?, ?, ?)', [userId, message, link]);

exports.notifyRoles = (roleNames, message, excludeId = 0, link = null) =>
  pool.query(
    `INSERT INTO notifications (user_id, message, link)
     SELECT u.user_id, ?, ? FROM users u JOIN roles r ON u.role_id = r.role_id
     WHERE r.role_name IN (?) AND u.user_id <> ? AND u.is_blocked = 0`,
    [message, link, roleNames, excludeId]
  );

// Notifies only the people who follow the post's author or its category.
exports.notifyFollowers = (authorId, categoryId, message, link, excludeId = 0) =>
  pool.query(
    `INSERT INTO notifications (user_id, message, link)
     SELECT DISTINCT u.user_id, ?, ? FROM follows f JOIN users u ON u.user_id = f.user_id
     WHERE u.is_blocked = 0 AND u.user_id <> ?
       AND ((f.target_type = 'author' AND f.target_id = ?)
         OR (f.target_type = 'category' AND f.target_id = ?))`,
    [message, link, excludeId, authorId, categoryId || 0]
  );

exports.getMyNotifications = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, notification_id DESC LIMIT 100',
    [req.user.user_id]
  );
  res.json(rows);
});

exports.unreadCount = asyncHandler(async (req, res) => {
  const [[{ count }]] = await pool.query(
    'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0',
    [req.user.user_id]
  );
  res.json({ count });
});

exports.markRead = asyncHandler(async (req, res) => {
  await pool.query('UPDATE notifications SET is_read = 1 WHERE notification_id = ? AND user_id = ?', [
    req.params.id,
    req.user.user_id,
  ]);
  res.json({ message: 'Marked as read' });
});

exports.markAllRead = asyncHandler(async (req, res) => {
  await pool.query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.user_id]);
  res.json({ message: 'All notifications marked as read' });
});

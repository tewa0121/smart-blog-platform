const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const { toId, str } = require('../utils/validate');
const { createNotification, notifyRoles } = require('./notificationController');

// POST /api/author-requests { message }   (Subscribers who want to write)
exports.create = asyncHandler(async (req, res) => {
  if (req.user.role !== 'Subscriber') throw new HttpError(400, 'Only readers can ask to become a writer');
  const message = str(req.body.message, 1000);
  if (message.length < 10) throw new HttpError(400, 'Please tell us a little about what you want to write (at least 10 characters)');
  const [pending] = await pool.query("SELECT request_id FROM author_requests WHERE user_id = ? AND status = 'Pending'", [req.user.user_id]);
  if (pending.length) throw new HttpError(409, 'You already have a request waiting for review');
  const [r] = await pool.query('INSERT INTO author_requests (user_id, message) VALUES (?, ?)', [req.user.user_id, message]);
  await notifyRoles(['Admin'], `${req.user.full_name} asked to become a writer`, req.user.user_id, '/dashboard/author-requests');
  res.status(201).json({ request_id: r.insertId, message: 'Request sent. We will notify you.' });
});

// GET /api/author-requests/mine
exports.mine = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    'SELECT request_id, message, status, admin_note, created_at FROM author_requests WHERE user_id = ? ORDER BY created_at DESC, request_id DESC LIMIT 1',
    [req.user.user_id]
  );
  res.json(rows[0] || null);
});

// GET /api/author-requests?status=Pending   (Admin)
exports.list = asyncHandler(async (req, res) => {
  const status = ['Pending', 'Approved', 'Rejected'].includes(req.query.status) ? req.query.status : null;
  const [rows] = await pool.query(
    `SELECT a.request_id, a.message, a.status, a.admin_note, a.created_at, u.user_id, u.full_name, u.username, u.email, r.role_name AS role
     FROM author_requests a JOIN users u ON u.user_id = a.user_id JOIN roles r ON r.role_id = u.role_id
     ${status ? 'WHERE a.status = ?' : ''} ORDER BY a.created_at DESC`,
    status ? [status] : []
  );
  res.json(rows);
});

// PATCH /api/author-requests/:id { action: 'approve' | 'reject', note }   (Admin)
exports.decide = asyncHandler(async (req, res) => {
  const { action } = req.body;
  if (!['approve', 'reject'].includes(action)) throw new HttpError(400, 'Action must be approve or reject');
  const [[reqRow]] = await pool.query('SELECT * FROM author_requests WHERE request_id = ?', [toId(req.params.id)]);
  if (!reqRow) throw new HttpError(404, 'Request not found');
  if (reqRow.status !== 'Pending') throw new HttpError(400, 'This request was already decided');
  const note = str(req.body.note, 500) || null;

  if (action === 'approve') {
    // Contributors submit for review; an admin can promote them further later.
    await pool.query(
      `UPDATE users SET role_id = (SELECT role_id FROM roles WHERE role_name = 'Contributor')
       WHERE user_id = ? AND role_id = (SELECT role_id FROM roles WHERE role_name = 'Subscriber')`,
      [reqRow.user_id]
    );
  }
  await pool.query('UPDATE author_requests SET status = ?, admin_note = ? WHERE request_id = ?', [
    action === 'approve' ? 'Approved' : 'Rejected', note, reqRow.request_id,
  ]);
  await createNotification(
    reqRow.user_id,
    action === 'approve'
      ? 'Your request was approved. You can now write posts and submit them for review.'
      : `Your request to become a writer was not approved${note ? `: ${note}` : '.'}`,
    action === 'approve' ? '/dashboard/create-post' : null
  );
  res.json({ message: `Request ${action === 'approve' ? 'approved' : 'rejected'}` });
});

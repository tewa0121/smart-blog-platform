const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');

exports.apply = asyncHandler(async (req, res) => {
  if (req.user.role !== 'Subscriber') return res.status(403).json({ message: 'Only subscriber accounts can apply to become authors.' });
  const message = String(req.body.message || '').trim();
  if (message.length < 30 || message.length > 1000)
    return res.status(400).json({ message: 'Please explain your writing interests in 30–1,000 characters.' });

  const connection = await pool.getConnection();
  let applicationId;
  try {
    await connection.beginTransaction();
    await connection.query('SELECT user_id FROM users WHERE user_id = ? FOR UPDATE', [req.user.user_id]);
    const [pending] = await connection.query(
      "SELECT application_id FROM author_applications WHERE user_id = ? AND status = 'Pending' LIMIT 1 FOR UPDATE",
      [req.user.user_id]
    );
    if (pending.length) {
      await connection.rollback();
      return res.status(409).json({ message: 'You already have an application awaiting review.' });
    }
    const [result] = await connection.query(
      'INSERT INTO author_applications (user_id, message) VALUES (?,?)',
      [req.user.user_id, message]
    );
    applicationId = result.insertId;
    await connection.query(
      `INSERT INTO notifications (user_id, message)
       SELECT u.user_id, ? FROM users u JOIN roles r ON u.role_id = r.role_id
       WHERE r.role_name = 'Admin' AND u.is_blocked = 0`,
      [`New author application from ${req.user.full_name}.`]
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  res.status(201).json({ application_id: applicationId, message: 'Your application has been submitted.' });
});

exports.mine = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    'SELECT application_id, message, status, reviewer_note, created_at, updated_at FROM author_applications WHERE user_id = ? ORDER BY created_at DESC',
    [req.user.user_id]
  );
  res.json(rows);
});

exports.list = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT a.application_id, a.user_id, a.message, a.status, a.reviewer_note, a.created_at,
            u.full_name, u.username, u.email
     FROM author_applications a JOIN users u ON u.user_id = a.user_id
     ORDER BY FIELD(a.status, 'Pending', 'Approved', 'Rejected'), a.created_at ASC LIMIT 300`
  );
  res.json(rows);
});

exports.review = asyncHandler(async (req, res) => {
  const action = req.body.action;
  const note = String(req.body.note || '').trim();
  if (!['approve', 'reject'].includes(action)) return res.status(400).json({ message: 'Action must be approve or reject.' });
  if (action === 'reject' && !note) return res.status(400).json({ message: 'A reason is required when rejecting an application.' });
  const connection = await pool.getConnection();
  let userId;
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query('SELECT * FROM author_applications WHERE application_id = ? FOR UPDATE', [req.params.id]);
    const application = rows[0];
    if (!application) {
      await connection.rollback();
      return res.status(404).json({ message: 'Application not found.' });
    }
    if (application.status !== 'Pending') {
      await connection.rollback();
      return res.status(409).json({ message: 'This application has already been reviewed.' });
    }
    userId = application.user_id;
    if (action === 'approve') {
      const [roles] = await connection.query("SELECT role_id FROM roles WHERE role_name = 'Author'");
      if (!roles.length) throw new Error('Author role is not configured.');
      await connection.query('UPDATE users SET role_id = ? WHERE user_id = ?', [roles[0].role_id, userId]);
    }
    const status = action === 'approve' ? 'Approved' : 'Rejected';
    await connection.query(
      'UPDATE author_applications SET status = ?, reviewer_note = ?, reviewed_by = ? WHERE application_id = ?',
      [status, action === 'reject' ? note : null, req.user.user_id, req.params.id]
    );
    const notification = action === 'approve'
      ? 'Your author application was approved. You can now create and publish articles.'
      : `Your author application was not approved: ${note}`;
    await connection.query('INSERT INTO notifications (user_id, message) VALUES (?,?)', [userId, notification]);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  res.json({ message: `Application ${action === 'approve' ? 'approved' : 'rejected'}.` });
});

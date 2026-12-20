const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const generateToken = require('../utils/generateToken');
const { isEmail, isUsername, isStrongEnough, str, toId, likeTerm } = require('../utils/validate');

async function roleExists(id) {
  const [rows] = await pool.query('SELECT role_id FROM roles WHERE role_id = ?', [id]);
  return rows.length > 0;
}

// Admin: list users
exports.getUsers = asyncHandler(async (req, res) => {
  const search = likeTerm(str(req.query.search, 100));
  const [rows] = await pool.query(
    `SELECT u.user_id, u.full_name, u.username, u.email, u.is_blocked, u.created_at,
            u.role_id, r.role_name AS role
     FROM users u JOIN roles r ON u.role_id = r.role_id
     WHERE u.full_name LIKE ? OR u.username LIKE ? OR u.email LIKE ?
     ORDER BY u.created_at DESC`,
    [search, search, search]
  );
  res.json(rows);
});

// Admin: register a user with any role
exports.createUser = asyncHandler(async (req, res) => {
  const full_name = str(req.body.full_name, 120);
  const username = str(req.body.username, 60);
  const email = str(req.body.email, 120).toLowerCase();
  const { password } = req.body;
  const role_id = toId(req.body.role_id);
  if (!full_name || !username || !email || !password || !role_id) throw new HttpError(400, 'All fields are required');
  if (!isUsername(username)) throw new HttpError(400, 'Username must be 3-30 characters: letters, numbers, dot, dash or underscore');
  if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid e-mail address');
  if (!isStrongEnough(password)) throw new HttpError(400, 'Password must be at least 8 characters');
  if (!(await roleExists(role_id))) throw new HttpError(400, 'Role does not exist');
  const [dup] = await pool.query('SELECT user_id FROM users WHERE email = ? OR username = ?', [email, username]);
  if (dup.length) throw new HttpError(409, 'Email or username already exists');
  const [r] = await pool.query(
    'INSERT INTO users (full_name, username, email, password, role_id, email_verified) VALUES (?,?,?,?,?,1)',
    [full_name, username, email, await bcrypt.hash(password, 10), role_id]
  );
  res.status(201).json({ user_id: r.insertId, message: 'User created' });
});

// Admin: assign role
exports.updateRole = asyncHandler(async (req, res) => {
  if (Number(req.params.id) === req.user.user_id) throw new HttpError(400, 'You cannot change your own role');
  const role_id = toId(req.body.role_id);
  if (!role_id || !(await roleExists(role_id))) throw new HttpError(400, 'Role does not exist');
  const [r] = await pool.query('UPDATE users SET role_id = ? WHERE user_id = ?', [role_id, req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'User not found');
  res.json({ message: 'Role updated' });
});

// Admin: block / unblock
exports.toggleBlock = asyncHandler(async (req, res) => {
  if (Number(req.params.id) === req.user.user_id) throw new HttpError(400, 'You cannot block yourself');
  const [r] = await pool.query('UPDATE users SET is_blocked = NOT is_blocked WHERE user_id = ?', [req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'User not found');
  res.json({ message: 'User status updated' });
});

// Admin: delete
exports.deleteUser = asyncHandler(async (req, res) => {
  if (Number(req.params.id) === req.user.user_id) throw new HttpError(400, 'You cannot delete yourself');
  const [r] = await pool.query('DELETE FROM users WHERE user_id = ?', [req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'User not found');
  res.json({ message: 'User deleted' });
});

// Any user: update own profile
exports.updateProfile = asyncHandler(async (req, res) => {
  const id = req.user.user_id;
  const full_name = str(req.body.full_name, 120) || req.user.full_name;
  const username = str(req.body.username, 60) || req.user.username;
  const email = (str(req.body.email, 120) || req.user.email).toLowerCase();
  const bio = req.body.bio !== undefined ? str(req.body.bio, 500) : req.user.bio;
  if (!isUsername(username)) throw new HttpError(400, 'Username must be 3-30 characters: letters, numbers, dot, dash or underscore');
  if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid e-mail address');

  const [dup] = await pool.query('SELECT user_id FROM users WHERE (email = ? OR username = ?) AND user_id <> ?', [email, username, id]);
  if (dup.length) throw new HttpError(409, 'Email or username already used');
  // A changed e-mail address has to be verified again
  const emailChanged = email !== req.user.email;
  await pool.query(
    'UPDATE users SET full_name = ?, username = ?, email = ?, bio = ?, email_verified = IF(?, 0, email_verified) WHERE user_id = ?',
    [full_name, username, email, bio || null, emailChanged ? 1 : 0, id]
  );
  res.json({ message: 'Profile updated' });
});

// Any user: change own password (returns a fresh token, older tokens stop working)
exports.changePassword = asyncHandler(async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!isStrongEnough(new_password)) throw new HttpError(400, 'New password must be at least 8 characters');
  const [[u]] = await pool.query('SELECT password FROM users WHERE user_id = ?', [req.user.user_id]);
  if (!(await bcrypt.compare(current_password || '', u.password))) throw new HttpError(400, 'Current password is incorrect');
  await pool.query('UPDATE users SET password = ?, password_changed_at = NOW() WHERE user_id = ?', [
    await bcrypt.hash(new_password, 10),
    req.user.user_id,
  ]);
  // let the clock tick over so the new token is newer than the change
  res.json({ message: 'Password changed', token: generateToken(req.user.user_id) });
});

// GET /api/users/:id/public   author page data
exports.getPublicProfile = asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  const [[u]] = await pool.query(
    `SELECT u.user_id, u.full_name, u.username, u.bio, u.created_at, r.role_name AS role,
       (SELECT COUNT(*) FROM posts p WHERE p.user_id = u.user_id AND p.status = 'Published') AS post_count,
       (SELECT COUNT(*) FROM follows f WHERE f.target_type = 'author' AND f.target_id = u.user_id) AS follower_count
     FROM users u JOIN roles r ON r.role_id = u.role_id WHERE u.user_id = ? AND u.is_blocked = 0`,
    [id]
  );
  if (!u || u.role === 'Subscriber') throw new HttpError(404, 'Author not found');
  let following = false;
  if (req.user) {
    const [f] = await pool.query(
      "SELECT 1 FROM follows WHERE user_id = ? AND target_type = 'author' AND target_id = ?", [req.user.user_id, id]);
    following = f.length > 0;
  }
  res.json({ ...u, following });
});

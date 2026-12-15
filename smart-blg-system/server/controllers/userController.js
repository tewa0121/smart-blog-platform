const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { normalizeEmail, isValidEmail, isValidUsername, isStrongPassword } = require('../utils/validators');

function removeUserUploads(images = []) {
  images.forEach((image) => {
    if (!image || !image.startsWith('/uploads/')) return;
    fs.promises.unlink(path.join(__dirname, '..', 'uploads', path.basename(image))).catch(() => {});
  });
}

// Admin: list users
exports.getUsers = asyncHandler(async (req, res) => {
  const search = `%${String(req.query.search || '').trim().slice(0, 100)}%`;
  const [rows] = await pool.query(
    `SELECT u.user_id, u.full_name, u.username, u.email, u.is_blocked, u.created_at,
            u.role_id, r.role_name AS role
     FROM users u JOIN roles r ON u.role_id = r.role_id
     WHERE u.full_name LIKE ? OR u.username LIKE ? OR u.email LIKE ?
     ORDER BY u.created_at DESC LIMIT 500`,
    [search, search, search]
  );
  res.json(rows);
});

// Admin: register a user with any role
exports.createUser = asyncHandler(async (req, res) => {
  const full_name = String(req.body.full_name || '').trim();
  const username = String(req.body.username || '').trim();
  const email = normalizeEmail(req.body.email);
  const password = String(req.body.password || '');
  const role_id = Number(req.body.role_id);
  if (!full_name || !username || !email || !password || !role_id)
    return res.status(400).json({ message: 'All fields are required.' });
  if (full_name.length > 120 || !isValidUsername(username) || !isValidEmail(email) || !isStrongPassword(password))
    return res.status(400).json({ message: 'Check the name, username, email and password requirements.' });
  const [[role]] = await pool.query('SELECT role_id FROM roles WHERE role_id = ?', [role_id]);
  if (!role) return res.status(400).json({ message: 'Selected role does not exist.' });
  const [dup] = await pool.query('SELECT user_id FROM users WHERE email = ? OR username = ?', [email, username]);
  if (dup.length) return res.status(409).json({ message: 'Email or username already exists' });
  const hash = await bcrypt.hash(password, 12);
  const [r] = await pool.query(
    'INSERT INTO users (full_name, username, email, password, role_id) VALUES (?,?,?,?,?)',
    [full_name, username, email, hash, role_id]
  );
  res.status(201).json({ user_id: r.insertId, message: 'User created' });
});

// Admin: assign role
exports.updateRole = asyncHandler(async (req, res) => {
  if (Number(req.params.id) === req.user.user_id)
    return res.status(400).json({ message: 'You cannot change your own role' });
  const roleId = Number(req.body.role_id);
  if (!Number.isInteger(roleId) || roleId < 1) return res.status(400).json({ message: 'A valid role is required.' });
  const [[role]] = await pool.query('SELECT role_id FROM roles WHERE role_id = ?', [roleId]);
  if (!role) return res.status(404).json({ message: 'Role not found.' });
  const [result] = await pool.query('UPDATE users SET role_id = ? WHERE user_id = ?', [roleId, req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ message: 'User not found.' });
  res.json({ message: 'Role updated.' });
});

// Admin: block / unblock
exports.toggleBlock = asyncHandler(async (req, res) => {
  if (Number(req.params.id) === req.user.user_id)
    return res.status(400).json({ message: 'You cannot block yourself' });
  const [result] = await pool.query('UPDATE users SET is_blocked = NOT is_blocked WHERE user_id = ?', [req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ message: 'User not found.' });
  res.json({ message: 'User status updated.' });
});

// Admin: delete
exports.deleteUser = asyncHandler(async (req, res) => {
  if (Number(req.params.id) === req.user.user_id)
    return res.status(400).json({ message: 'You cannot delete yourself' });
  const [images] = await pool.query('SELECT image FROM posts WHERE user_id = ?', [req.params.id]);
  const [result] = await pool.query('DELETE FROM users WHERE user_id = ?', [req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ message: 'User not found.' });
  removeUserUploads(images.map((item) => item.image));
  res.json({ message: 'User deleted.' });
});

// Any user: update own profile
exports.updateProfile = asyncHandler(async (req, res) => {
  const fullName = String(req.body.full_name || req.user.full_name).trim();
  const username = String(req.body.username || req.user.username).trim();
  const email = normalizeEmail(req.body.email || req.user.email);
  const id = req.user.user_id;
  if (!fullName || fullName.length > 120 || !isValidUsername(username) || !isValidEmail(email))
    return res.status(400).json({ message: 'Enter a valid name, username and email address.' });
  const [dup] = await pool.query(
    'SELECT user_id FROM users WHERE (email = ? OR username = ?) AND user_id <> ?',
    [email, username, id]
  );
  if (dup.length) return res.status(409).json({ message: 'Email or username already used' });
  await pool.query('UPDATE users SET full_name = ?, username = ?, email = ? WHERE user_id = ?', [
    fullName,
    username,
    email,
    id,
  ]);
  res.json({ message: 'Profile updated' });
});

// Any user: change own password
exports.changePassword = asyncHandler(async (req, res) => {
  const current_password = String(req.body.current_password || '');
  const new_password = String(req.body.new_password || '');
  if (new_password.length < 10 || new_password.length > 128)
    return res.status(400).json({ message: 'New password must be at least 10 characters' });
  const [[u]] = await pool.query('SELECT password FROM users WHERE user_id = ?', [req.user.user_id]);
  if (!(await bcrypt.compare(current_password || '', u.password)))
    return res.status(400).json({ message: 'Current password is incorrect' });
  await pool.query('UPDATE users SET password = ? WHERE user_id = ?', [
    await bcrypt.hash(new_password, 12),
    req.user.user_id,
  ]);
  res.json({ message: 'Password changed' });
});
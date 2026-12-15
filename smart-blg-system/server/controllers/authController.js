const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const generateToken = require('../utils/generateToken');
const { normalizeEmail, isValidEmail, isValidUsername, isStrongPassword } = require('../utils/validators');

const publicUser = (u) => ({
  user_id: u.user_id,
  full_name: u.full_name,
  username: u.username,
  email: u.email,
  role: u.role,
});

exports.register = asyncHandler(async (req, res) => {
  const full_name = String(req.body.full_name || '').trim();
  const username = String(req.body.username || '').trim();
  const email = normalizeEmail(req.body.email);
  const password = String(req.body.password || '');
  if (!full_name || !username || !email || !password)
    return res.status(400).json({ message: 'All fields are required.' });
  if (full_name.length > 120 || username.length > 60 || email.length > 120)
    return res.status(400).json({ message: 'One or more fields exceed the allowed length.' });
  if (!isValidEmail(email))
    return res.status(400).json({ message: 'Enter a valid email address.' });
  if (!isValidUsername(username))
    return res.status(400).json({ message: 'Username must be 3–60 characters and use letters, numbers, dots, underscores or hyphens.' });
  if (!isStrongPassword(password))
    return res.status(400).json({ message: 'Password must be at least 10 characters.' });

  const [dup] = await pool.query('SELECT user_id FROM users WHERE email = ? OR username = ?', [email, username]);
  if (dup.length) return res.status(409).json({ message: 'Email or username already exists.' });

  const [[role]] = await pool.query("SELECT role_id FROM roles WHERE role_name = 'Subscriber'");
  if (!role) return res.status(500).json({ message: 'Subscriber role is not configured.' });
  const hash = await bcrypt.hash(password, 12);
  const [result] = await pool.query(
    'INSERT INTO users (full_name, username, email, password, role_id) VALUES (?,?,?,?,?)',
    [full_name, username, email, hash, role.role_id]
  );
  const user = { user_id: result.insertId, full_name, username, email, role: 'Subscriber' };
  res.status(201).json({ token: generateToken(user.user_id), user });
});

exports.login = asyncHandler(async (req, res) => {
  const identifier = String(req.body.identifier || req.body.username || req.body.email || '').trim();
  const password = String(req.body.password || '');
  if (!identifier || !password)
    return res.status(400).json({ message: 'Username/email and password are required.' });

  const [rows] = await pool.query(
    `SELECT u.*, r.role_name AS role FROM users u JOIN roles r ON u.role_id = r.role_id
     WHERE u.username = ? OR u.email = ?`,
    [identifier, identifier.toLowerCase()]
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({ message: 'Invalid username/email or password.' });
  if (user.is_blocked) return res.status(403).json({ message: 'Your account is blocked. Contact an administrator.' });

  res.json({ token: generateToken(user.user_id), user: publicUser(user) });
});

exports.me = asyncHandler(async (req, res) => res.json(publicUser(req.user)));

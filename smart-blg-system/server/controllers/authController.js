const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const generateToken = require('../utils/generateToken');
const HttpError = require('../utils/httpError');
const { isEmail, isUsername, isStrongEnough, str } = require('../utils/validate');
const tokens = require('../utils/authTokens');
const { sendMail, mailEnabled } = require('../utils/mailer');
const { siteUrl, isProd } = require('../config/env');

const publicUser = (u) => ({
  user_id: u.user_id,
  full_name: u.full_name,
  username: u.username,
  email: u.email,
  bio: u.bio || '',
  role: u.role,
  email_verified: Boolean(u.email_verified),
});

async function sendVerification(user) {
  const token = await tokens.issue(user.user_id, 'verify', 60 * 24);
  const link = `${siteUrl}/verify-email?token=${token}`;
  await sendMail({
    to: user.email,
    subject: 'Verify your e-mail for Smart Blog',
    text: `Hello ${user.full_name},\n\nPlease confirm your e-mail address:\n${link}\n\nThe link works for 24 hours.`,
  }).catch((e) => console.error('mail failed:', e.message));
  return link;
}

// POST /api/auth/register  (public registration always creates a Subscriber)
exports.register = asyncHandler(async (req, res) => {
  const full_name = str(req.body.full_name, 120);
  const username = str(req.body.username, 60);
  const email = str(req.body.email, 120).toLowerCase();
  const { password } = req.body;

  if (!full_name || !username || !email || !password) throw new HttpError(400, 'All fields are required');
  if (!isUsername(username)) throw new HttpError(400, 'Username must be 3-30 characters: letters, numbers, dot, dash or underscore');
  if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid e-mail address');
  if (!isStrongEnough(password)) throw new HttpError(400, 'Password must be at least 8 characters');

  const [dup] = await pool.query('SELECT user_id FROM users WHERE email = ? OR username = ?', [email, username]);
  if (dup.length) throw new HttpError(409, 'Email or username already exists');

  const [[role]] = await pool.query("SELECT role_id FROM roles WHERE role_name = 'Subscriber'");
  const hash = await bcrypt.hash(password, 10);
  const [result] = await pool.query(
    'INSERT INTO users (full_name, username, email, password, role_id) VALUES (?,?,?,?,?)',
    [full_name, username, email, hash, role.role_id]
  );
  const user = { user_id: result.insertId, full_name, username, email, role: 'Subscriber', email_verified: 0 };
  await sendVerification(user);
  res.status(201).json({ token: generateToken(user.user_id), user: publicUser(user) });
});

// POST /api/auth/login  (username OR email)
exports.login = asyncHandler(async (req, res) => {
  const identifier = str(req.body.identifier || req.body.username || req.body.email, 120);
  const { password } = req.body;
  if (!identifier || !password || typeof password !== 'string')
    throw new HttpError(400, 'Username and password are required');

  const [rows] = await pool.query(
    `SELECT u.*, r.role_name AS role FROM users u JOIN roles r ON u.role_id = r.role_id
     WHERE u.username = ? OR u.email = ?`,
    [identifier, identifier.toLowerCase()]
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password)))
    throw new HttpError(401, 'Invalid username or password');
  if (user.is_blocked) throw new HttpError(403, 'Your account is blocked');

  res.json({ token: generateToken(user.user_id), user: publicUser(user) });
});

// GET /api/auth/me
exports.me = asyncHandler(async (req, res) => res.json(publicUser(req.user)));

// POST /api/auth/forgot-password { email }
// Always answers the same way so nobody can find out which e-mails are registered.
exports.forgotPassword = asyncHandler(async (req, res) => {
  const email = str(req.body.email, 120).toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid e-mail address');

  const body = { message: 'If this e-mail is registered, a reset link has been sent.' };
  const [[user]] = await pool.query('SELECT user_id, full_name, email, is_blocked FROM users WHERE email = ?', [email]);
  if (user && !user.is_blocked) {
    const token = await tokens.issue(user.user_id, 'reset', 60);
    const link = `${siteUrl}/reset-password?token=${token}`;
    const sent = await sendMail({
      to: user.email,
      subject: 'Reset your Smart Blog password',
      text: `Hello ${user.full_name},\n\nUse this link to choose a new password:\n${link}\n\nThe link works for 1 hour. If you did not ask for it, ignore this message.`,
    }).catch((e) => { console.error('mail failed:', e.message); return false; });
    // Development convenience only: without SMTP the link is returned instead of e-mailed.
    if (!sent && !isProd && !mailEnabled()) body.dev_reset_link = link;
  }
  res.json(body);
});

// POST /api/auth/reset-password { token, new_password }
exports.resetPassword = asyncHandler(async (req, res) => {
  const { token, new_password } = req.body;
  if (!isStrongEnough(new_password)) throw new HttpError(400, 'Password must be at least 8 characters');
  const userId = await tokens.consume(token, 'reset');
  if (!userId) throw new HttpError(400, 'This reset link is invalid or has expired');
  await pool.query('UPDATE users SET password = ?, password_changed_at = NOW() WHERE user_id = ?', [
    await bcrypt.hash(new_password, 10),
    userId,
  ]);
  res.json({ message: 'Password changed. You can now log in.' });
});

// POST /api/auth/verify-email { token }
exports.verifyEmail = asyncHandler(async (req, res) => {
  const userId = await tokens.consume(req.body.token, 'verify');
  if (!userId) throw new HttpError(400, 'This verification link is invalid or has expired');
  await pool.query('UPDATE users SET email_verified = 1 WHERE user_id = ?', [userId]);
  res.json({ message: 'E-mail verified. Thank you!' });
});

// POST /api/auth/resend-verification
exports.resendVerification = asyncHandler(async (req, res) => {
  if (req.user.email_verified) return res.json({ message: 'Your e-mail is already verified' });
  const link = await sendVerification(req.user);
  const body = { message: 'Verification e-mail sent' };
  if (!isProd && !mailEnabled()) body.dev_verify_link = link;
  res.json(body);
});

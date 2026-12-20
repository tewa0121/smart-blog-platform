const crypto = require('crypto');
const { pool } = require('../config/db');

const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');

// Creates a one-time token; only its hash is stored.
exports.issue = async (userId, purpose, minutes) => {
  const token = crypto.randomBytes(32).toString('hex');
  await pool.query("UPDATE auth_tokens SET used_at = NOW() WHERE user_id = ? AND purpose = ? AND used_at IS NULL", [userId, purpose]);
  await pool.query(
    'INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at) VALUES (?,?,?, DATE_ADD(NOW(), INTERVAL ? MINUTE))',
    [userId, purpose, hash(token), minutes]
  );
  return token;
};

// Returns the user_id if the token is valid, and marks it as used.
exports.consume = async (token, purpose) => {
  if (typeof token !== 'string' || token.length < 20) return null;
  const [rows] = await pool.query(
    `SELECT token_id, user_id FROM auth_tokens
     WHERE token_hash = ? AND purpose = ? AND used_at IS NULL AND expires_at > NOW()`,
    [hash(token), purpose]
  );
  if (!rows.length) return null;
  const [r] = await pool.query('UPDATE auth_tokens SET used_at = NOW() WHERE token_id = ? AND used_at IS NULL', [rows[0].token_id]);
  return r.affectedRows ? rows[0].user_id : null;
};

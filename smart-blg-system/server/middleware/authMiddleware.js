const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

const SQL = `SELECT u.user_id, u.full_name, u.username, u.email, u.is_blocked, r.role_name AS role
             FROM users u JOIN roles r ON u.role_id = r.role_id WHERE u.user_id = ?`;

async function getUser(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  const [rows] = await pool.query(SQL, [decoded.id]);
  return rows[0] || null;
}

function isInvalidToken(error) {
  return error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError;
}

exports.protect = async (req, res, next) => {
  try {
    const user = await getUser(req);
    if (!user) return res.status(401).json({ message: 'Not authorized. Please log in.' });
    if (user.is_blocked) return res.status(403).json({ message: 'Your account is blocked.' });
    req.user = user;
    return next();
  } catch (error) {
    if (isInvalidToken(error)) return res.status(401).json({ message: 'Your session is invalid or expired. Please log in again.' });
    return next(error);
  }
};

exports.optionalAuth = async (req, res, next) => {
  try {
    const user = await getUser(req);
    if (user && !user.is_blocked) req.user = user;
    return next();
  } catch (error) {
    if (isInvalidToken(error)) return next();
    return next(error);
  }
};

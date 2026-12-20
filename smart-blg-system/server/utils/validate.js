const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME = /^[A-Za-z0-9_.-]{3,30}$/;

exports.isEmail = (v) => typeof v === 'string' && v.length <= 120 && EMAIL.test(v.trim());
exports.isUsername = (v) => typeof v === 'string' && USERNAME.test(v.trim());
exports.isStrongEnough = (v) => typeof v === 'string' && v.length >= 8 && v.length <= 100;
exports.str = (v, max = 255) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
exports.toId = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// Escapes % and _ so user input is matched literally by LIKE.
exports.likeTerm = (v) => `%${String(v).replace(/[\\%_]/g, '\\$&')}%`;

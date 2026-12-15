exports.normalizeEmail = (value) => String(value || '').trim().toLowerCase();
exports.isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ''));
exports.isValidUsername = (value) => /^[a-zA-Z0-9_.-]{3,60}$/.test(String(value || ''));
exports.isStrongPassword = (value) => typeof value === 'string' && value.length >= 10 && value.length <= 128;
exports.isValidPostTitle = (value) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 255;
exports.isValidPostContent = (value) => typeof value === 'string' && value.trim().length > 0 && value.length <= 100000;

// File storage. Files live in UPLOAD_DIR (default: server/uploads).
// On hosts with an ephemeral disk, point UPLOAD_DIR at a persistent volume.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads'));
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

exports.UPLOAD_DIR = UPLOAD_DIR;

exports.save = async (buffer, ext) => {
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  await fs.promises.writeFile(path.join(UPLOAD_DIR, name), buffer);
  return `/uploads/${name}`;
};

// Removes a file given its public path ("/uploads/x.png"). Never throws.
exports.remove = async (publicPath) => {
  if (!publicPath || !publicPath.startsWith('/uploads/')) return;
  const file = path.join(UPLOAD_DIR, path.basename(publicPath));
  await fs.promises.unlink(file).catch(() => {});
};

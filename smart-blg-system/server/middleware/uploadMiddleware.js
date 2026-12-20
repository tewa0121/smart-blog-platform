const multer = require('multer');
const HttpError = require('../utils/httpError');
const storage = require('../utils/storage');

// Files are held in memory first so their real content can be checked
// before anything is written to disk.
const parser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

// Detects the real image type from the file signature (never trust the
// client's MIME type or file name).
function detectImage(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.subarray(0, 4).toString('latin1') === 'GIF8') return 'gif';
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  return null;
}

// Use: upload('image') -> req.uploadedPath is set when a valid image was sent.
const upload = (field) => [
  (req, res, next) =>
    parser.single(field)(req, res, (err) => {
      if (!err) return next();
      if (err.code === 'LIMIT_FILE_SIZE') return next(new HttpError(400, 'Image is too large (max 5 MB)'));
      return next(new HttpError(400, 'Upload failed'));
    }),
  async (req, res, next) => {
    try {
      if (!req.file) return next();
      const ext = detectImage(req.file.buffer);
      if (!ext) return next(new HttpError(400, 'Only real image files (jpg, png, gif, webp) are allowed'));
      req.uploadedPath = await storage.save(req.file.buffer, ext);
      next();
    } catch (e) {
      next(e);
    }
  },
];

module.exports = upload;
module.exports.detectImage = detectImage;

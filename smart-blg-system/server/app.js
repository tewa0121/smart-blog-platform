const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const { clientOrigins, isProd } = require('./config/env');
const storage = require('./utils/storage');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const { apiLimiter } = require('./middleware/rateLimit');

const app = express();
app.set('trust proxy', Number(process.env.TRUST_PROXY || 0));

app.use(
  helmet({
    // The web app may live on another origin and load images from /uploads
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'", ...clientOrigins],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  })
);
app.use(compression());

// Only the configured web app(s) may call the API from a browser.
const devOrigins = isProd ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173'];
const allowed = new Set([...clientOrigins, ...devOrigins]);
app.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || allowed.has(origin)),
    maxAge: 600,
  })
);
app.use(express.json({ limit: '1mb' }));

// Uploads are plain images: never let the browser guess another type or run anything.
app.use(
  '/uploads',
  express.static(storage.UPLOAD_DIR, {
    index: false,
    dotfiles: 'ignore',
    maxAge: '7d',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    },
  })
);

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api', apiLimiter);

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/roles', require('./routes/roleRoutes'));
app.use('/api/categories', require('./routes/categoryRoutes'));
app.use('/api/tags', require('./routes/tagRoutes'));
app.use('/api/posts', require('./routes/postRoutes'));
app.use('/api/comments', require('./routes/commentRoutes'));
app.use('/api/follows', require('./routes/followRoutes'));
app.use('/api/author-requests', require('./routes/authorRequestRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/ai', require('./routes/aiRoutes'));
app.use('/api/settings', require('./routes/settingsRoutes'));

app.use('/api', (req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.path}` }));
require('./middleware/seo')(app);

app.use(notFound);
app.use(errorHandler);

module.exports = app;

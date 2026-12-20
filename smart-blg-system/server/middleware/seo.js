// When the built web app (client/dist) sits next to the server, the server can
// serve it itself. Then every article page gets its own <title> and Open Graph
// tags in the HTML, so shared links show a proper preview.
const fs = require('fs');
const path = require('path');
const express = require('express');
const { pool } = require('../config/db');
const { siteUrl } = require('../config/env');

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function inject(html, { title, description, image, url, type = 'website' }) {
  const tags = [
    `<meta name="description" content="${esc(description)}" />`,
    `<meta property="og:type" content="${type}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    image ? `<meta property="og:image" content="${esc(image)}" />` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
  ].join('\n    ');
  return html
    .replace(/<title>.*?<\/title>/s, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description"[^>]*>\s*/g, '')
    .replace(/<meta property="og:[^>]*>\s*/g, '')
    .replace('</head>', `    ${tags}\n  </head>`);
}

module.exports = function seo(app) {
  const dist = path.resolve(process.env.CLIENT_DIST || path.join(__dirname, '..', '..', 'client', 'dist'));
  const indexFile = path.join(dist, 'index.html');
  const hasClient = fs.existsSync(indexFile);
  const base = (req) => siteUrl.startsWith('http://localhost') ? `${req.protocol}://${req.get('host')}` : siteUrl;

  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /dashboard\nSitemap: ${base(req)}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', async (req, res, next) => {
    try {
      const [rows] = await pool.query(
        "SELECT post_id, COALESCE(published_at, updated_at) AS d FROM posts WHERE status = 'Published' ORDER BY d DESC LIMIT 5000");
      const b = base(req);
      const urls = [`<url><loc>${b}/home</loc></url>`].concat(
        rows.map((r) => `<url><loc>${b}/posts/${r.post_id}</loc><lastmod>${new Date(r.d).toISOString()}</lastmod></url>`));
      res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`);
    } catch (e) { next(e); }
  });

  if (!hasClient) return;
  let template = fs.readFileSync(indexFile, 'utf8');
  app.use(express.static(dist, { index: false, maxAge: '1h' }));

  app.get('/posts/:id', async (req, res, next) => {
    try {
      const [[p]] = await pool.query(
        "SELECT title, excerpt, image FROM posts WHERE post_id = ? AND status = 'Published'", [Number(req.params.id) || 0]);
      if (!p) return next();
      const b = base(req);
      res.type('html').send(inject(template, {
        title: `${p.title} · Smart Blog`,
        description: p.excerpt || p.title,
        image: p.image ? `${b}${p.image}` : '',
        url: `${b}/posts/${req.params.id}`,
        type: 'article',
      }));
    } catch (e) { next(e); }
  });

  // every other page of the single-page app
  app.get(/^\/(?!api\/|uploads\/).*/, (req, res) => res.type('html').send(template));
};
module.exports.inject = inject;

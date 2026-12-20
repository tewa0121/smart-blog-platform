// Removes uploaded images that no post uses any more.
//   npm run cleanup:uploads            -> lists them (dry run)
//   npm run cleanup:uploads -- --delete -> deletes them
require('../config/env');
const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');
const { UPLOAD_DIR } = require('../utils/storage');

(async () => {
  const del = process.argv.includes('--delete');
  const [posts] = await pool.query('SELECT image, content FROM posts');
  const used = new Set();
  for (const p of posts) {
    if (p.image) used.add(path.basename(p.image));
    for (const m of p.content.matchAll(/\/uploads\/([\w.-]+)/g)) used.add(m[1]);
  }
  const dayAgo = Date.now() - 24 * 3600 * 1000; // keep very recent files: they may belong to a post still being written
  let count = 0;
  for (const f of fs.readdirSync(UPLOAD_DIR)) {
    if (f.startsWith('.') || used.has(f)) continue;
    const file = path.join(UPLOAD_DIR, f);
    if (fs.statSync(file).mtimeMs > dayAgo) continue;
    count++;
    console.log(`${del ? 'deleted' : 'unused'}: ${f}`);
    if (del) fs.unlinkSync(file);
  }
  console.log(`${count} unused file(s)${del ? ' deleted' : ' found. Run with --delete to remove them'}.`);
  await pool.end();
})().catch((e) => { console.error(e.message); process.exit(1); });

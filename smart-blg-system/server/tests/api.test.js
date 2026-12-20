const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { boot, PNG } = require('./helpers');

let t; // test context
let author, contributor, editor, reader, reader2;

before(async () => {
  t = await boot();
  author = await t.makeUser('Author');
  contributor = await t.makeUser('Contributor');
  editor = await t.makeUser('Editor');
  reader = await t.makeUser('Subscriber');
  reader2 = await t.makeUser('Subscriber');
});
after(() => t.close());

const post = (u, over = {}) =>
  u.c.post('/api/posts', { title: 'A title', content: '# Heading\n\nSome **bold** text for the post.', status: 'Published', ...over });

// ---------------------------------------------------------------- auth
test('register validates input and creates a Subscriber', async () => {
  const bad = await t.api.post('/api/auth/register').send({ full_name: 'X', username: 'x', email: 'nope', password: '123' });
  assert.equal(bad.status, 400);
  const badMail = await t.api.post('/api/auth/register').send({ full_name: 'X', username: 'validname', email: 'nope', password: 'longenough1' });
  assert.match(badMail.body.message, /e-mail/i);
  const short = await t.api.post('/api/auth/register').send({ full_name: 'X', username: 'validname', email: 'a@b.co', password: '1234567' });
  assert.match(short.body.message, /8 characters/);

  const ok = await t.api.post('/api/auth/register').send({ full_name: 'New Person', username: 'newperson', email: 'New@Test.local', password: 'longenough1' });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.user.role, 'Subscriber');
  assert.equal(ok.body.user.email, 'new@test.local');
  assert.equal(ok.body.user.email_verified, false);
  assert.equal(ok.body.user.password, undefined);

  const dup = await t.api.post('/api/auth/register').send({ full_name: 'N', username: 'newperson', email: 'other@test.local', password: 'longenough1' });
  assert.equal(dup.status, 409);
});

test('login rejects wrong password; blocked users are locked out immediately', async () => {
  const wrong = await t.api.post('/api/auth/login').send({ identifier: 'admin', password: 'nope' });
  assert.equal(wrong.status, 401);
  const victim = await t.makeUser('Subscriber');
  assert.equal((await victim.c.get('/api/auth/me')).status, 200);
  await t.admin.put(`/api/users/${victim.id}/block`);
  assert.equal((await victim.c.get('/api/auth/me')).status, 403);
});

test('password reset: link works once, old password stops working, old tokens are revoked', async () => {
  const u = await t.makeUser('Subscriber');
  const unknown = await t.api.post('/api/auth/forgot-password').send({ email: 'ghost@test.local' });
  assert.equal(unknown.status, 200);
  assert.equal(unknown.body.dev_reset_link, undefined, 'must not reveal unknown e-mails');

  const res = await t.api.post('/api/auth/forgot-password').send({ email: u.email });
  assert.equal(res.status, 200);
  const token = new URL(res.body.dev_reset_link).searchParams.get('token');

  assert.equal((await t.api.post('/api/auth/reset-password').send({ token, new_password: 'short' })).status, 400);
  assert.equal((await t.api.post('/api/auth/reset-password').send({ token: 'x'.repeat(64), new_password: 'BrandNew123' })).status, 400);
  await new Promise((r) => setTimeout(r, 1100));
  assert.equal((await t.api.post('/api/auth/reset-password').send({ token, new_password: 'BrandNew123' })).status, 200);
  assert.equal((await t.api.post('/api/auth/reset-password').send({ token, new_password: 'AnotherOne123' })).status, 400, 'token is single-use');

  assert.equal((await t.api.post('/api/auth/login').send({ identifier: u.username, password: 'Passw0rd!' })).status, 401);
  assert.equal((await t.api.post('/api/auth/login').send({ identifier: u.username, password: 'BrandNew123' })).status, 200);
  assert.equal((await u.c.get('/api/auth/me')).status, 401, 'token issued before the reset is revoked');
});

test('changing the password returns a fresh token and revokes the old one', async () => {
  const u = await t.makeUser('Subscriber');
  await new Promise((r) => setTimeout(r, 1100));
  const r = await u.c.put('/api/users/password', { current_password: 'Passw0rd!', new_password: 'Different123' });
  assert.equal(r.status, 200);
  assert.equal((await u.c.get('/api/auth/me')).status, 401);
  const fresh = t.as(r.body.token);
  assert.equal((await fresh.get('/api/auth/me')).status, 200);
});

test('e-mail verification token marks the user as verified', async () => {
  const reg = await t.api.post('/api/auth/register').send({ full_name: 'V', username: 'verifyme', email: 'v@test.local', password: 'longenough1' });
  const c = t.as(reg.body.token);
  const resend = await c.post('/api/auth/resend-verification', {});
  const token = new URL(resend.body.dev_verify_link).searchParams.get('token');
  assert.equal((await t.api.post('/api/auth/verify-email').send({ token })).status, 200);
  assert.equal((await c.get('/api/auth/me')).body.email_verified, true);
});

// ---------------------------------------------------------------- security
test('errors never leak database details', async () => {
  const res = await t.api.get('/api/posts?page=abc&limit=-5');
  assert.equal(res.status, 200);
  const dup = await t.admin.post('/api/categories', { category_name: 'Education' });
  assert.equal(dup.status, 409);
  const bad = await t.api.post('/api/auth/login').set('Content-Type', 'application/json').send('{bad json');
  assert.equal(bad.status, 400);
  assert.equal(bad.body.message, 'Invalid JSON body');
});

test('security headers are set and CORS only allows the web app', async () => {
  const res = await t.api.get('/api/health').set('Origin', 'http://localhost:5173');
  assert.ok(res.headers['content-security-policy']);
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['x-powered-by'], undefined);
  assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:5173');
  const evil = await t.api.get('/api/health').set('Origin', 'https://evil.example');
  assert.equal(evil.headers['access-control-allow-origin'], undefined);
});

test('uploads: real images only, stored under a safe name, orphans removed', async () => {
  const fake = await t.api.post('/api/posts/images').set('Authorization', `Bearer ${author.token}`)
    .attach('image', Buffer.from('<script>alert(1)</script>'), { filename: 'x.png', contentType: 'image/png' });
  assert.equal(fake.status, 400);
  assert.match(fake.body.message, /real image/);

  const ok = await t.api.post('/api/posts/images').set('Authorization', `Bearer ${author.token}`)
    .attach('image', PNG, { filename: 'evil.html', contentType: 'text/html' });
  assert.equal(ok.status, 201);
  assert.match(ok.body.url, /^\/uploads\/\d+-[0-9a-f]{12}\.png$/);

  const file = await t.api.get(ok.body.url);
  assert.equal(file.status, 200);
  assert.equal(file.headers['x-content-type-options'], 'nosniff');
  assert.match(file.headers['content-security-policy'], /sandbox/);

  const anon = await t.api.post('/api/posts/images').attach('image', PNG, 'a.png');
  assert.equal(anon.status, 401);
  const sub = await t.api.post('/api/posts/images').set('Authorization', `Bearer ${reader.token}`).attach('image', PNG, 'a.png');
  assert.equal(sub.status, 403);
});

test('replacing a post image deletes the old file', async () => {
  const fs = require('fs');
  const path = require('path');
  const create = await t.api.post('/api/posts').set('Authorization', `Bearer ${author.token}`)
    .field('title', 'With image').field('content', 'Body text').field('status', 'Draft').attach('image', PNG, 'a.png');
  assert.equal(create.status, 201);
  const id = create.body.post_id;
  const first = (await author.c.get(`/api/posts/${id}`)).body.image;
  const dir = process.env.UPLOAD_DIR;
  assert.ok(fs.existsSync(path.join(dir, path.basename(first))));
  const upd = await t.api.put(`/api/posts/${id}`).set('Authorization', `Bearer ${author.token}`).attach('image', PNG, 'b.png');
  assert.equal(upd.status, 200);
  assert.ok(!fs.existsSync(path.join(dir, path.basename(first))), 'old image removed');
  const del = await author.c.del(`/api/posts/${id}`);
  assert.equal(del.status, 200);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.png'));
  assert.ok(files.length <= 1);
});

// ---------------------------------------------------------------- posts & workflow
test('contributors cannot publish; editors approve and publish; published_at is set once', async () => {
  const denied = await post(contributor, { status: 'Published' });
  assert.equal(denied.status, 403);
  const create = await post(contributor, { status: 'Pending', title: 'Needs review' });
  assert.equal(create.status, 201);
  const id = create.body.post_id;

  const inbox = (await editor.c.get('/api/notifications')).body;
  const n = inbox.find((x) => x.message.includes('Needs review'));
  assert.ok(n, 'editor was notified');
  assert.equal(n.link, `/dashboard/review/${id}`);

  assert.equal((await contributor.c.patch(`/api/posts/${id}/review`, { action: 'publish' })).status, 403);
  assert.equal((await editor.c.patch(`/api/posts/${id}/review`, { action: 'reject' })).status, 400, 'reason required');
  assert.equal((await editor.c.patch(`/api/posts/${id}/review`, { action: 'approve' })).status, 200);
  assert.equal((await editor.c.patch(`/api/posts/${id}/review`, { action: 'publish' })).status, 200);

  const p = (await t.api.get(`/api/posts/${id}`)).body;
  assert.equal(p.status, 'Published');
  assert.ok(p.published_at);
  const locked = await contributor.c.put(`/api/posts/${id}`, { title: 'Hacked' });
  assert.equal(locked.status, 403);
});

test('lists are sorted by publish date, not creation date, and never return full content', async () => {
  const early = await post(author, { status: 'Draft', title: 'Written first, published last' });
  const later = await post(author, { status: 'Published', title: 'Written second, published first' });
  await new Promise((r) => setTimeout(r, 1100));
  await author.c.put(`/api/posts/${early.body.post_id}`, { status: 'Published' });

  const list = (await t.api.get('/api/posts?limit=50')).body;
  const titles = list.posts.map((p) => p.title);
  assert.ok(titles.indexOf('Written first, published last') < titles.indexOf('Written second, published first'));
  assert.equal(list.posts[0].content, undefined);
  assert.ok(list.posts[0].excerpt.length > 0);
  assert.ok(list.posts[0].reading_time >= 1);
  assert.ok(!list.posts[0].excerpt.includes('**'), 'excerpt is plain text');
  assert.ok(later.body.post_id);
});

test('re-publishing does not notify followers again, first publication does', async () => {
  await reader.c.post('/api/follows', { type: 'author', id: author.id });
  const before = (await reader.c.get('/api/notifications/unread-count')).body.count;
  const p = await post(author, { status: 'Published', title: 'Followed post' });
  const after1 = (await reader.c.get('/api/notifications/unread-count')).body.count;
  assert.equal(after1, before + 1);
  const notif = (await reader.c.get('/api/notifications')).body[0];
  assert.equal(notif.link, `/posts/${p.body.post_id}`);

  await author.c.put(`/api/posts/${p.body.post_id}`, { status: 'Draft' });
  await author.c.put(`/api/posts/${p.body.post_id}`, { status: 'Published' });
  assert.equal((await reader.c.get('/api/notifications/unread-count')).body.count, after1);
  // people who do not follow anything get nothing
  assert.equal((await reader2.c.get('/api/notifications')).body.length, 0);
});

test('search ranks title matches first and treats % and _ literally', async () => {
  await post(author, { title: 'Quantum basics', content: 'An introduction.' });
  await post(author, { title: 'Cooking', content: 'We mention quantum once in the body.' });
  const r = (await t.api.get('/api/posts?search=quantum')).body;
  assert.equal(r.posts[0].title, 'Quantum basics');
  assert.equal(r.total, 2);
  const wild = (await t.api.get('/api/posts?search=%25')).body;
  assert.equal(wild.total, 0);
});

test('tags, category filter, featured and related posts', async () => {
  const cats = (await t.api.get('/api/categories')).body;
  const tech = cats.find((c) => c.category_name === 'Technology').category_id;
  const a = await post(author, { title: 'Node tips', category_id: tech, tags: 'Node JS, javascript, #Tips' });
  const b = await post(author, { title: 'More JS', category_id: tech, tags: 'javascript' });
  const c = await post(author, { title: 'Unrelated', tags: 'cooking' });
  const detail = (await t.api.get(`/api/posts/${a.body.post_id}`)).body;
  assert.deepEqual(detail.tags.map((x) => x.slug).sort(), ['javascript', 'node-js', 'tips']);

  const byTag = (await t.api.get('/api/posts?tag=javascript')).body;
  assert.equal(byTag.total, 2);
  const byCat = (await t.api.get(`/api/posts?category=${tech}`)).body;
  assert.ok(byCat.posts.every((p) => p.category_name === 'Technology'));

  const related = (await t.api.get(`/api/posts/${a.body.post_id}/related`)).body;
  assert.equal(related[0].title, 'More JS');
  assert.ok(!related.some((p) => p.title === 'Unrelated'));

  const tags = (await t.api.get('/api/tags')).body;
  assert.equal(tags[0].slug, 'javascript');

  assert.equal((await author.c.patch(`/api/posts/${b.body.post_id}/feature`, { featured: true })).status, 403);
  assert.equal((await editor.c.patch(`/api/posts/${b.body.post_id}/feature`, { featured: true })).status, 200);
  const featured = (await t.api.get('/api/posts/featured')).body;
  assert.equal(featured[0].title, 'More JS');
  assert.ok(c.body.post_id);
});

test('likes, bookmarks, views and the personal feed', async () => {
  const p = await post(author, { title: 'Likeable' });
  const id = p.body.post_id;
  assert.equal((await t.api.post(`/api/posts/${id}/like`)).status, 401);
  const like = await reader2.c.post(`/api/posts/${id}/like`, {});
  assert.deepEqual([like.body.active, like.body.like_count], [true, 1]);
  const unlike = await reader2.c.post(`/api/posts/${id}/like`, {});
  assert.deepEqual([unlike.body.active, unlike.body.like_count], [false, 0]);
  await reader2.c.post(`/api/posts/${id}/like`, {});

  await reader2.c.post(`/api/posts/${id}/bookmark`, {});
  const view = (await reader2.c.get(`/api/posts/${id}`)).body;
  assert.equal(view.liked, true);
  assert.equal(view.bookmarked, true);
  assert.equal((await t.api.get(`/api/posts/${id}`)).body.liked, false);
  assert.equal((await reader2.c.get('/api/posts/bookmarks')).body[0].title, 'Likeable');

  await t.api.post(`/api/posts/${id}/view`);
  await t.api.post(`/api/posts/${id}/view`);
  assert.equal((await t.api.get(`/api/posts/${id}`)).body.views, 1, 'same visitor counts once');

  // feed: nothing followed -> latest posts, flagged not personalised
  const generic = (await reader2.c.get('/api/posts/feed')).body;
  assert.equal(generic.personalized, false);
  assert.ok(generic.posts.length > 0);
  // follow a category -> only that category
  const cats = (await t.api.get('/api/categories')).body;
  const health = cats.find((c) => c.category_name === 'Health').category_id;
  await post(author, { title: 'Healthy', category_id: health });
  await reader2.c.post('/api/follows', { type: 'category', id: health });
  const feed = (await reader2.c.get('/api/posts/feed')).body;
  assert.equal(feed.personalized, true);
  assert.deepEqual(feed.posts.map((x) => x.title), ['Healthy']);
  const mine = (await reader2.c.get('/api/follows/mine')).body;
  assert.equal(mine.categories[0].name, 'Health');
  assert.equal((await reader2.c.post('/api/follows', { type: 'author', id: reader2.id })).status, 400);
});

test('drafts are private; author pages and public profile', async () => {
  const d = await post(author, { status: 'Draft', title: 'Secret draft' });
  assert.equal((await t.api.get(`/api/posts/${d.body.post_id}`)).status, 403);
  assert.equal((await author.c.get(`/api/posts/${d.body.post_id}`)).status, 200);
  assert.equal((await t.api.get(`/api/comments/post/${d.body.post_id}`)).status, 403);

  await author.c.put('/api/users/profile', { bio: 'I write about things.' });
  const prof = (await reader.c.get(`/api/users/${author.id}/public`)).body;
  assert.equal(prof.bio, 'I write about things.');
  assert.equal(prof.following, true);
  assert.ok(prof.post_count > 3);
  assert.equal(prof.email, undefined);
  assert.equal((await t.api.get(`/api/users/${reader.id}/public`)).status, 404, 'readers have no public page');

  const byAuthor = (await t.api.get(`/api/posts?author=${author.id}&limit=50`)).body;
  assert.ok(byAuthor.posts.every((p) => p.author_username === author.username));
});

// ---------------------------------------------------------------- comments
test('comments: replies, editing, pagination, permissions', async () => {
  const p = (await post(author, { title: 'Discuss me' })).body.post_id;
  const first = await reader.c.post(`/api/comments/post/${p}`, { comment_text: 'First!' });
  assert.equal(first.status, 201);
  const reply = await reader2.c.post(`/api/comments/post/${p}`, { comment_text: 'Reply', parent_id: first.body.comment_id });
  const nested = await reader.c.post(`/api/comments/post/${p}`, { comment_text: 'Reply to reply', parent_id: reply.body.comment_id });
  assert.equal(nested.status, 201);

  const list = (await t.api.get(`/api/comments/post/${p}`)).body;
  assert.equal(list.total, 3);
  assert.equal(list.comments.length, 1);
  assert.equal(list.comments[0].replies.length, 2, 'replies are one level deep');

  assert.equal((await reader2.c.put(`/api/comments/${first.body.comment_id}`, { comment_text: 'hijack' })).status, 403);
  assert.equal((await reader.c.put(`/api/comments/${first.body.comment_id}`, { comment_text: 'First (edited)' })).status, 200);
  const after = (await t.api.get(`/api/comments/post/${p}`)).body.comments[0];
  assert.equal(after.comment_text, 'First (edited)');
  assert.ok(after.edited_at);

  for (let i = 0; i < 11; i++) await reader.c.post(`/api/comments/post/${p}`, { comment_text: `c${i}` });
  const page1 = (await t.api.get(`/api/comments/post/${p}?limit=5`)).body;
  const page3 = (await t.api.get(`/api/comments/post/${p}?limit=5&page=3`)).body;
  assert.equal(page1.pages, 3);
  assert.equal(page1.comments.length, 5);
  assert.equal(page3.comments.length, 2);

  assert.equal((await reader.c.post(`/api/comments/post/${p}`, { comment_text: '   ' })).status, 400);
  assert.equal((await reader.c.post(`/api/comments/post/${p}`, { comment_text: 'x'.repeat(2001) })).status, 400);

  // deleting the parent removes its replies
  assert.equal((await editor.c.del(`/api/comments/${first.body.comment_id}`)).status, 200);
  assert.equal((await t.api.get(`/api/comments/post/${p}`)).body.total, 11);

  await t.admin.put('/api/settings', { comments_enabled: false });
  assert.equal((await reader.c.post(`/api/comments/post/${p}`, { comment_text: 'closed' })).status, 403);
  await t.admin.put('/api/settings', { comments_enabled: true });
});

// ---------------------------------------------------------------- growth
test('"become a writer" request flow', async () => {
  const u = await t.makeUser('Subscriber');
  assert.equal((await author.c.post('/api/author-requests', { message: 'I am already a writer' })).status, 403);
  assert.equal((await u.c.post('/api/author-requests', { message: 'short' })).status, 400);
  assert.equal((await u.c.post('/api/author-requests', { message: 'I would like to write about local news.' })).status, 201);
  assert.equal((await u.c.post('/api/author-requests', { message: 'I would like to write about local news.' })).status, 409);
  assert.equal((await u.c.get('/api/author-requests/mine')).body.status, 'Pending');

  assert.equal((await u.c.get('/api/author-requests')).status, 403);
  const pending = (await t.admin.get('/api/author-requests?status=Pending')).body;
  const mine = pending.find((r) => r.user_id === u.id);
  assert.ok(mine);
  assert.equal((await t.admin.patch(`/api/author-requests/${mine.request_id}`, { action: 'approve' })).status, 200);
  assert.equal((await u.c.get('/api/auth/me')).body.role, 'Contributor');
  assert.equal((await u.c.get('/api/notifications')).body[0].link, '/dashboard/create-post');
  assert.equal((await t.admin.patch(`/api/author-requests/${mine.request_id}`, { action: 'approve' })).status, 400);
});

test('admin guards: roles, categories and reports', async () => {
  assert.equal((await reader.c.get('/api/users')).status, 403);
  assert.equal((await t.admin.put(`/api/users/${reader.id}/role`, { role_id: 999 })).status, 400);
  assert.equal((await t.admin.put('/api/categories/9999', { category_name: 'Zzz' })).status, 404);
  const r = (await t.admin.get('/api/reports')).body;
  assert.ok(r.totals.users > 5 && 'likes' in r.totals && 'views' in r.totals);
});

// ---------------------------------------------------------------- writing assistant over HTTP
test('writing assistant endpoints', async () => {
  const g = await author.c.post('/api/ai/grammar', { text: 'See https://example.com for docs, e.g. the docs.' });
  assert.equal(g.body.corrected, 'See https://example.com for docs, e.g. the docs.');
  assert.equal(g.body.issues.length, 0);
  const s = await author.c.post('/api/ai/suggest', { title: '', content: 'Students learn at the university every day. The school teacher helps each student study.' });
  assert.equal(s.body.suggestedCategory.category_name, 'Education');
  assert.equal((await reader.c.post('/api/ai/grammar', { text: 'x' })).status, 403);
});

// ---------------------------------------------------------------- sitemap
test('robots.txt and sitemap.xml', async () => {
  assert.match((await t.api.get('/robots.txt')).text, /Sitemap:/);
  const sm = (await t.api.get('/sitemap.xml')).text;
  assert.match(sm, /<urlset/);
  assert.match(sm, /\/posts\/\d+/);
});

test('upgrade from the first database version keeps data (migration)', async () => {
  const mysql = require('mysql2/promise');
  const name = `${process.env.DB_NAME}_old`;
  const c = await mysql.createConnection({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD, multipleStatements: true });
  await c.query(`DROP DATABASE IF EXISTS \`${name}\`; CREATE DATABASE \`${name}\`; USE \`${name}\`;
    CREATE TABLE roles (role_id INT AUTO_INCREMENT PRIMARY KEY, role_name VARCHAR(50) NOT NULL UNIQUE, description VARCHAR(255));
    CREATE TABLE users (user_id INT AUTO_INCREMENT PRIMARY KEY, full_name VARCHAR(120) NOT NULL, username VARCHAR(60) NOT NULL UNIQUE, email VARCHAR(120) NOT NULL UNIQUE, password VARCHAR(255) NOT NULL, role_id INT NOT NULL, is_blocked TINYINT(1) DEFAULT 0, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE categories (category_id INT AUTO_INCREMENT PRIMARY KEY, category_name VARCHAR(80) NOT NULL UNIQUE);
    CREATE TABLE posts (post_id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, category_id INT, title VARCHAR(255) NOT NULL, content LONGTEXT NOT NULL, image VARCHAR(255), status ENUM('Draft','Pending','Approved','Rejected','Published') DEFAULT 'Draft', reviewer_note VARCHAR(500), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP);
    CREATE TABLE comments (comment_id INT AUTO_INCREMENT PRIMARY KEY, post_id INT NOT NULL, user_id INT NOT NULL, comment_text TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE notifications (notification_id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, message VARCHAR(500) NOT NULL, is_read TINYINT(1) DEFAULT 0, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE settings (setting_key VARCHAR(60) PRIMARY KEY, setting_value VARCHAR(255) NOT NULL);
    INSERT INTO roles (role_name) VALUES ('Admin'),('Subscriber');
    INSERT INTO users (full_name, username, email, password, role_id) VALUES ('Old', 'old', 'old@x.co', 'x', 1);
    INSERT INTO posts (user_id, title, content, status) VALUES (1, 'Old post', 'Some **old** content here', 'Published');`);
  await c.end();

  // run the real initDB against the old schema in a child process
  const { execFileSync } = require('child_process');
  const out = execFileSync(process.execPath, ['-e', "require('./config/db').initDB().then(async()=>{const {pool}=require('./config/db');const [[p]]=await pool.query('SELECT status,published_at,excerpt,word_count FROM posts');const [[u]]=await pool.query('SELECT email_verified FROM users WHERE username=\\'old\\'');console.log(JSON.stringify({p,u}));process.exit(0)})"], {
    cwd: require('path').join(__dirname, '..'),
    env: { ...process.env, DB_NAME: name },
  }).toString().trim().split('\n').pop();
  const { p, u } = JSON.parse(out);
  assert.ok(p.published_at, 'published_at back-filled');
  assert.equal(p.excerpt, 'Some old content here');
  assert.equal(p.word_count, 4);
  assert.equal(u.email_verified, 1);
  const c2 = await mysql.createConnection({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD });
  await c2.query(`DROP DATABASE \`${name}\``);
  await c2.end();
});

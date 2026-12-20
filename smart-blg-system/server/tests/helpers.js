// Shared set-up for the integration tests. They need a real MySQL/MariaDB server:
// set TEST_DB_* variables, or the defaults below are used (a throw-away database
// named smart_blog_test is created and wiped).
process.env.NODE_ENV = 'test';
process.env.DB_HOST = process.env.TEST_DB_HOST || process.env.DB_HOST || '127.0.0.1';
process.env.DB_PORT = process.env.TEST_DB_PORT || process.env.DB_PORT || '3306';
process.env.DB_USER = process.env.TEST_DB_USER || process.env.DB_USER || 'root';
process.env.DB_PASSWORD = process.env.TEST_DB_PASSWORD || process.env.DB_PASSWORD || 'root';
process.env.DB_NAME = process.env.TEST_DB_NAME || 'smart_blog_test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123';
process.env.ADMIN_USERNAME = 'admin';
process.env.ADMIN_EMAIL = 'admin@test.local';
process.env.ADMIN_PASSWORD = 'Admin@12345';
process.env.UPLOAD_DIR = require('path').join(require('os').tmpdir(), `blog-test-uploads-${process.pid}`);
process.env.AUTH_RATE_MAX = process.env.AUTH_RATE_MAX || '1000';
process.env.COMMENT_RATE_MAX = process.env.COMMENT_RATE_MAX || '1000';

const mysql = require('mysql2/promise');
const request = require('supertest');

async function resetDatabase() {
  const c = await mysql.createConnection({
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD,
  });
  await c.query(`DROP DATABASE IF EXISTS \`${process.env.DB_NAME}\``);
  await c.end();
}

async function boot() {
  await resetDatabase();
  const { initDB, pool } = require('../config/db');
  await initDB();
  const app = require('../app');
  const api = request(app);

  const login = async (identifier, password) => (await api.post('/api/auth/login').send({ identifier, password })).body;
  const as = (token) => ({
    get: (u) => api.get(u).set('Authorization', `Bearer ${token}`),
    post: (u, b) => api.post(u).set('Authorization', `Bearer ${token}`).send(b),
    put: (u, b) => api.put(u).set('Authorization', `Bearer ${token}`).send(b),
    patch: (u, b) => api.patch(u).set('Authorization', `Bearer ${token}`).send(b),
    del: (u) => api.delete(u).set('Authorization', `Bearer ${token}`),
    raw: (m, u) => api[m](u).set('Authorization', `Bearer ${token}`),
  });

  const admin = as((await login('admin', 'Admin@12345')).token);
  const roles = Object.fromEntries((await admin.get('/api/roles')).body.map((r) => [r.role_name, r.role_id]));

  // Creates a user with the given role and returns { id, token, c (client) }
  let n = 0;
  async function makeUser(role) {
    n += 1;
    const username = `${role.toLowerCase()}${n}`;
    const body = { full_name: `${role} ${n}`, username, email: `${username}@test.local`, password: 'Passw0rd!', role_id: roles[role] };
    const r = await admin.post('/api/users', body);
    if (r.status !== 201) throw new Error(`makeUser failed: ${JSON.stringify(r.body)}`);
    const l = await login(username, 'Passw0rd!');
    return { id: l.user.user_id, token: l.token, c: as(l.token), username, email: body.email };
  }

  return { api, pool, as, login, admin, roles, makeUser, close: () => pool.end() };
}

// 1x1 transparent PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

module.exports = { boot, PNG };

process.env.AUTH_RATE_MAX = '5';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { boot } = require('./helpers');

let t;
before(async () => { process.env.AUTH_RATE_MAX = '5'; t = await boot(); });
after(() => t.close());

test('login is rate limited', async () => {
  let last;
  for (let i = 0; i < 8; i++) last = await t.api.post('/api/auth/login').send({ identifier: 'admin', password: 'wrong' });
  assert.equal(last.status, 429);
  assert.match(last.body.message, /Too many attempts/);
});

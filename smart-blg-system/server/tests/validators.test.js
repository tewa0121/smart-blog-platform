const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeEmail, isValidEmail, isValidUsername, isStrongPassword,
  isValidPostTitle, isValidPostContent,
} = require('../utils/validators');

test('normalizes email addresses consistently', () => {
  assert.equal(normalizeEmail('  Reader@Example.COM '), 'reader@example.com');
});

test('validates email format', () => {
  assert.equal(isValidEmail('reader@example.com'), true);
  assert.equal(isValidEmail('reader@invalid'), false);
  assert.equal(isValidEmail('not-an-email'), false);
});

test('validates usernames without whitespace or unsafe characters', () => {
  assert.equal(isValidUsername('writer_01'), true);
  assert.equal(isValidUsername('ab'), false);
  assert.equal(isValidUsername('writer name'), false);
});

test('requires a strong password length', () => {
  assert.equal(isStrongPassword('long-password-1'), true);
  assert.equal(isStrongPassword('short'), false);
  assert.equal(isStrongPassword('x'.repeat(129)), false);
});

test('validates article title and body bounds', () => {
  assert.equal(isValidPostTitle('A useful title'), true);
  assert.equal(isValidPostTitle(' '), false);
  assert.equal(isValidPostTitle('x'.repeat(256)), false);
  assert.equal(isValidPostContent('A complete article'), true);
  assert.equal(isValidPostContent('  '), false);
  assert.equal(isValidPostContent('x'.repeat(100001)), false);
});

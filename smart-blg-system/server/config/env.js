// Loads and validates environment variables once, at start-up.
require('dotenv').config();

const isProd = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

const WEAK_SECRETS = ['change_this_to_a_long_random_string', 'secret', 'changeme'];

function validate() {
  const problems = [];
  for (const key of ['DB_HOST', 'DB_USER', 'DB_NAME']) {
    if (!process.env[key]) problems.push(`${key} is missing`);
  }
  const secret = process.env.JWT_SECRET || '';
  if (!secret) problems.push('JWT_SECRET is missing');
  else if (isProd && (secret.length < 32 || WEAK_SECRETS.includes(secret)))
    problems.push('JWT_SECRET must be a random string of at least 32 characters in production');
  return problems;
}

const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);

module.exports = {
  isProd,
  isTest,
  validate,
  // Browser origins that may call the API (comma separated in CLIENT_URL).
  clientOrigins: list(process.env.CLIENT_URL),
  // Public URL of the web app, used in e-mails and link previews.
  siteUrl: (process.env.SITE_URL || list(process.env.CLIENT_URL)[0] || 'http://localhost:5173').replace(/\/$/, ''),
  requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION === 'true',
};

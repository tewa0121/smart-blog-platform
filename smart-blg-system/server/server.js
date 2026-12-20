const { validate } = require('./config/env');
const problems = validate();
if (problems.length) {
  console.error('Configuration problems:\n - ' + problems.join('\n - '));
  console.error('Copy server/.env.example to server/.env and fill it in.');
  process.exit(1);
}

const app = require('./app');
const { initDB } = require('./config/db');

const PORT = process.env.PORT || 5000;

initDB()
  .then(() => app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`)))
  .catch((err) => {
    console.error('Database initialization failed:', err.message);
    process.exit(1);
  });

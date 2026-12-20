const fs = require('fs');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('./env');
const { makeExcerpt, countWords } = require('../utils/text');

const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;

// SSL is opt-in: DB_SSL=true for managed databases (Aiven, PlanetScale...),
// DB_SSL_CA=/path/ca.pem to verify the server certificate.
// For local MySQL/MAMP leave it unset.
function sslConfig() {
  if (process.env.DB_SSL !== 'true') return {};
  const ssl = { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' };
  if (process.env.DB_SSL_CA) ssl.ca = fs.readFileSync(process.env.DB_SSL_CA, 'utf8');
  return { ssl };
}

const connection = () => ({
  host: DB_HOST,
  port: Number(DB_PORT || 3306),
  user: DB_USER,
  password: DB_PASSWORD,
  ...sslConfig(),
});

// Pool used by all controllers
const pool = mysql.createPool({
  ...connection(),
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
});

const tables = [
  `CREATE TABLE IF NOT EXISTS roles (
    role_id INT AUTO_INCREMENT PRIMARY KEY,
    role_name VARCHAR(50) NOT NULL UNIQUE,
    description VARCHAR(255)
  )`,

  `CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    username VARCHAR(60) NOT NULL UNIQUE,
    email VARCHAR(120) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role_id INT NOT NULL,
    is_blocked TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(role_id)
  )`,

  `CREATE TABLE IF NOT EXISTS categories (
    category_id INT AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(80) NOT NULL UNIQUE
  )`,

  `CREATE TABLE IF NOT EXISTS posts (
    post_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    category_id INT,
    title VARCHAR(255) NOT NULL,
    content LONGTEXT NOT NULL,
    image VARCHAR(255),
    status ENUM('Draft','Pending','Approved','Rejected','Published') DEFAULT 'Draft',
    reviewer_note VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE SET NULL
  )`,

  `CREATE TABLE IF NOT EXISTS comments (
    comment_id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    user_id INT NOT NULL,
    comment_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES posts(post_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS notifications (
    notification_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    message VARCHAR(500) NOT NULL,
    is_read TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS settings (
    setting_key VARCHAR(60) PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS tags (
    tag_id INT AUTO_INCREMENT PRIMARY KEY,
    tag_name VARCHAR(40) NOT NULL,
    slug VARCHAR(40) NOT NULL UNIQUE
  )`,

  `CREATE TABLE IF NOT EXISTS post_tags (
    post_id INT NOT NULL,
    tag_id INT NOT NULL,
    PRIMARY KEY (post_id, tag_id),
    FOREIGN KEY (post_id) REFERENCES posts(post_id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES tags(tag_id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS post_likes (
    post_id INT NOT NULL,
    user_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (post_id, user_id),
    FOREIGN KEY (post_id) REFERENCES posts(post_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS bookmarks (
    post_id INT NOT NULL,
    user_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (post_id, user_id),
    FOREIGN KEY (post_id) REFERENCES posts(post_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
  )`,

  // A reader follows an author or a category (target_type tells which).
  `CREATE TABLE IF NOT EXISTS follows (
    user_id INT NOT NULL,
    target_type ENUM('author','category') NOT NULL,
    target_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, target_type, target_id),
    KEY idx_follow_target (target_type, target_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
  )`,

  // Password-reset and e-mail-verification tokens (only a hash is stored).
  `CREATE TABLE IF NOT EXISTS auth_tokens (
    token_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    purpose ENUM('reset','verify') NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    KEY idx_token_hash (token_hash),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS author_requests (
    request_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    message VARCHAR(1000) NOT NULL,
    status ENUM('Pending','Approved','Rejected') DEFAULT 'Pending',
    admin_note VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
  )`,
];

// Columns added after the first version. Existing databases are upgraded in place.
const columns = [
  ['users', 'bio', 'VARCHAR(500) NULL'],
  ['users', 'email_verified', 'TINYINT(1) NOT NULL DEFAULT 0'],
  ['users', 'password_changed_at', 'DATETIME NULL'],
  ['posts', 'excerpt', 'VARCHAR(400) NULL'],
  ['posts', 'word_count', 'INT NOT NULL DEFAULT 0'],
  ['posts', 'views', 'INT NOT NULL DEFAULT 0'],
  ['posts', 'published_at', 'TIMESTAMP NULL DEFAULT NULL'],
  ['posts', 'is_featured', 'TINYINT(1) NOT NULL DEFAULT 0'],
  ['comments', 'parent_id', 'INT NULL'],
  ['comments', 'edited_at', 'TIMESTAMP NULL DEFAULT NULL'],
  ['notifications', 'link', 'VARCHAR(255) NULL'],
];

const indexes = [
  ['posts', 'idx_posts_status_pub', '(status, published_at)'],
  ['posts', 'idx_posts_user', '(user_id, status)'],
  ['comments', 'idx_comments_post', '(post_id, parent_id)'],
  ['notifications', 'idx_notif_user', '(user_id, is_read)'],
];

const roles = [
  ['Admin', 'Full control of the whole system'],
  ['Editor', 'Reviews, edits, approves and publishes posts'],
  ['Author', 'Writes and publishes own posts'],
  ['Contributor', 'Writes posts and submits them for review'],
  ['Subscriber', 'Reads posts and comments'],
];

const categories = ['Education', 'Technology', 'Health', 'News', 'Business'];

async function hasColumn(table, column) {
  const [rows] = await pool.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  return rows.length > 0;
}

async function hasIndex(table, index) {
  const [rows] = await pool.query(
    `SELECT 1 FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [table, index]
  );
  return rows.length > 0;
}

async function migrate() {
  const added = new Set();
  for (const [table, column, ddl] of columns) {
    if (!(await hasColumn(table, column))) {
      await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${ddl}`);
      added.add(`${table}.${column}`);
    }
  }

  // comments.parent_id needs its foreign key (replies are deleted with their parent)
  const [fk] = await pool.query(
    `SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'comments'
       AND COLUMN_NAME = 'parent_id' AND REFERENCED_TABLE_NAME IS NOT NULL`
  );
  if (!fk.length) {
    await pool.query(
      'ALTER TABLE comments ADD CONSTRAINT fk_comment_parent FOREIGN KEY (parent_id) REFERENCES comments(comment_id) ON DELETE CASCADE'
    );
  }

  for (const [table, name, cols] of indexes) {
    if (!(await hasIndex(table, name))) await pool.query(`ALTER TABLE \`${table}\` ADD INDEX ${name} ${cols}`);
  }

  // Data upgrades for databases created by the first version
  if (added.has('users.email_verified')) await pool.query('UPDATE users SET email_verified = 1');
  await pool.query(
    "UPDATE posts SET published_at = updated_at WHERE status = 'Published' AND published_at IS NULL"
  );
  const [needExcerpt] = await pool.query('SELECT post_id, content FROM posts WHERE excerpt IS NULL');
  for (const p of needExcerpt) {
    await pool.query('UPDATE posts SET excerpt = ?, word_count = ? WHERE post_id = ?', [
      makeExcerpt(p.content),
      countWords(p.content),
      p.post_id,
    ]);
  }
}

async function initDB() {
  // 1. Try to create the database if it does not exist (managed clouds usually forbid this)
  try {
    const conn = await mysql.createConnection(connection());
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await conn.end();
  } catch {
    console.log('Note: could not create the database (normal on managed clouds). Using the existing one.');
  }

  // 2. Tables, then upgrades for older databases
  for (const sql of tables) await pool.query(sql);
  await migrate();

  // 3. Seed roles, categories, settings
  for (const [name, desc] of roles) {
    await pool.query('INSERT IGNORE INTO roles (role_name, description) VALUES (?, ?)', [name, desc]);
  }
  for (const c of categories) {
    await pool.query('INSERT IGNORE INTO categories (category_name) VALUES (?)', [c]);
  }
  await pool.query(
    "INSERT IGNORE INTO settings (setting_key, setting_value) VALUES ('comments_enabled', 'true')"
  );

  // 4. Seed the default admin
  const { ADMIN_NAME, ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !ADMIN_USERNAME) {
    console.warn('ADMIN_EMAIL, ADMIN_USERNAME and ADMIN_PASSWORD are not all set: default admin was not created.');
  } else {
    const [existing] = await pool.query('SELECT user_id FROM users WHERE email = ?', [ADMIN_EMAIL]);
    if (existing.length === 0) {
      const [[adminRole]] = await pool.query("SELECT role_id FROM roles WHERE role_name = 'Admin'");
      await pool.query(
        'INSERT INTO users (full_name, username, email, password, role_id, email_verified) VALUES (?,?,?,?,?,1)',
        [ADMIN_NAME || 'System Admin', ADMIN_USERNAME, ADMIN_EMAIL, await bcrypt.hash(ADMIN_PASSWORD, 10), adminRole.role_id]
      );
      console.log('Default admin created:', ADMIN_EMAIL);
    }
  }

  console.log(`Database "${DB_NAME}" and all tables are ready`);
}

module.exports = { pool, initDB };

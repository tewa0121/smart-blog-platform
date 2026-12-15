const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;

// Enable TLS explicitly for managed providers; verify certificates by default.
const sslConfig = String(process.env.DB_SSL || 'false').toLowerCase() === 'true'
  ? { ssl: { rejectUnauthorized: String(process.env.DB_SSL_REJECT_UNAUTHORIZED || 'true').toLowerCase() !== 'false' } }
  : {};

// Pool used by all controllers
const pool = mysql.createPool({
  host: DB_HOST,
  port: Number(DB_PORT || 3306),
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
  connectTimeout: 10000,
  charset: 'utf8mb4',
  timezone: 'Z',
  ...sslConfig, // Enable TLS only when DB_SSL=true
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
    published_at TIMESTAMP NULL DEFAULT NULL,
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

  `CREATE TABLE IF NOT EXISTS author_applications (
    application_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    message VARCHAR(1000) NOT NULL,
    status ENUM('Pending','Approved','Rejected') DEFAULT 'Pending',
    reviewer_note VARCHAR(500),
    reviewed_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (reviewed_by) REFERENCES users(user_id) ON DELETE SET NULL
  )`,
];

async function ensureIndex(table, index, columns) {
  const [[row]] = await pool.query(
    'SELECT COUNT(*) AS total FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = ? AND index_name = ?',
    [table, index]
  );
  if (Number(row.total) === 0) await pool.query(`ALTER TABLE ${table} ADD INDEX ${index} (${columns})`);
}

const roles = [
  ['Admin', 'Full control of the whole system'],
  ['Editor', 'Reviews, edits, approves and publishes posts'],
  ['Author', 'Writes and publishes own posts'],
  ['Contributor', 'Writes posts and submits them for review'],
  ['Subscriber', 'Reads posts and comments'],
];

const categories = ['Education', 'Technology', 'Health', 'News', 'Business'];

async function initDB() {
  // 1. Create the database when permissions allow; managed providers may pre-create it.
  let bootstrapConnection;
  try {
    if (!/^[A-Za-z0-9_]+$/.test(DB_NAME || '')) {
      throw new Error('DB_NAME may contain only letters, numbers and underscores.');
    }
    bootstrapConnection = await mysql.createConnection({
      host: DB_HOST,
      port: Number(DB_PORT || 3306),
      user: DB_USER,
      password: DB_PASSWORD,
      ...sslConfig,
    });
    await bootstrapConnection.query(
      'CREATE DATABASE IF NOT EXISTS `' + DB_NAME + '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'
    );
  } catch (err) {
    console.log('Note: Database creation was skipped; attempting to use the configured database.');
  } finally {
    if (bootstrapConnection) await bootstrapConnection.end().catch(() => {});
  }

  // 2. Create all tables
  for (const sql of tables) await pool.query(sql);

  // Forward-only compatibility migration for existing installations.
  const [postColumns] = await pool.query("SHOW COLUMNS FROM posts LIKE 'published_at'");
  if (!postColumns.length) await pool.query('ALTER TABLE posts ADD COLUMN published_at TIMESTAMP NULL DEFAULT NULL AFTER updated_at');
  await pool.query("UPDATE posts SET published_at = COALESCE(published_at, updated_at) WHERE status = 'Published'");
  await ensureIndex('posts', 'idx_posts_publication', 'status, published_at, post_id');
  await ensureIndex('posts', 'idx_posts_author_updated', 'user_id, updated_at');
  await ensureIndex('comments', 'idx_comments_post_created', 'post_id, created_at');
  await ensureIndex('notifications', 'idx_notifications_user_unread', 'user_id, is_read, created_at');
  await ensureIndex('bookmarks', 'idx_bookmarks_user_created', 'user_id, created_at');

  // 3. Seed roles
  for (const [name, desc] of roles) {
    await pool.query(
      'INSERT IGNORE INTO roles (role_name, description) VALUES (?, ?)',
      [name, desc]
    );
  }

  // 4. Seed categories
  for (const c of categories) {
    await pool.query('INSERT IGNORE INTO categories (category_name) VALUES (?)', [c]);
  }
  
  // 4b. Seed settings
  await pool.query(
    "INSERT IGNORE INTO settings (setting_key, setting_value) VALUES ('comments_enabled', 'true')"
  );
  
  // 5. Seed default admin. Credentials are mandatory for a predictable first install.
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD || !process.env.ADMIN_NAME) {
    throw new Error('ADMIN_NAME, ADMIN_USERNAME, ADMIN_EMAIL and ADMIN_PASSWORD must be configured.');
  }
  const [existing] = await pool.query('SELECT user_id FROM users WHERE email = ?', [
    process.env.ADMIN_EMAIL.trim().toLowerCase(),
  ]);
  if (existing.length === 0) {
    const [[adminRole]] = await pool.query(
      "SELECT role_id FROM roles WHERE role_name = 'Admin'"
    );
    const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
    await pool.query(
      'INSERT INTO users (full_name, username, email, password, role_id) VALUES (?,?,?,?,?)',
      [
        process.env.ADMIN_NAME,
        process.env.ADMIN_USERNAME,
        process.env.ADMIN_EMAIL.trim().toLowerCase(),
        hash,
        adminRole.role_id,
      ]
    );
    console.log('Default admin created:', process.env.ADMIN_EMAIL);
  }

  console.log(`Database "${DB_NAME}" and all tables are ready`);
}

module.exports = { pool, initDB };
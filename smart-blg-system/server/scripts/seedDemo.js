// Fills the database with demo authors, articles, tags, likes and comments so the
// site does not look empty:  npm run seed:demo
// Demo accounts all use the password  Demo@1234
require('../config/env');
const bcrypt = require('bcryptjs');
const { pool, initDB } = require('../config/db');
const { makeExcerpt, countWords, parseTags } = require('../utils/text');

const PASSWORD = 'Demo@1234';

const people = [
  ['Selam Bekele', 'selam', 'Author', 'Teacher and writer. I write about learning, study habits and education in Ethiopia.'],
  ['Dawit Alemu', 'dawit', 'Author', 'Software engineer. Notes on code, tools and building things for the web.'],
  ['Hana Tesfaye', 'hana', 'Editor', 'Editor at Smart Blog. I keep the writing clear and the facts straight.'],
  ['Abel Girma', 'abel', 'Subscriber', ''],
  ['Meron Hailu', 'meron', 'Subscriber', ''],
];

const articles = [
  ['selam', 'Education', 'How to study for exams without burning out',
    'study, exams, productivity',
    `Exam season does not have to mean sleepless nights. Here is a simple plan that works.

## 1. Start with the end date

Count the days until the exam and divide the material into equal parts. **Small daily goals** beat one giant weekend of cramming.

## 2. Use active recall

Reading notes again feels productive but teaches little. Instead:

- close the book and write down what you remember
- explain the topic aloud to a friend
- solve past questions under a timer

## 3. Protect your sleep

> Memory is stored while you sleep. A tired brain cannot learn what a rested brain would have kept.

Aim for the same bedtime every night, especially in the week before the exam.

## A last tip

Study in blocks of 45 minutes and rest for 10. Your focus will thank you.`],
  ['selam', 'Education', 'ጥሩ የንባብ ልማድ እንዴት መገንባት ይቻላል?',
    'ንባብ, ትምህርት, ልማድ',
    `ንባብ የእውቀት መሠረት ነው። ጥሩ የንባብ ልማድ ለመገንባት ትልቅ ጥረት አያስፈልግም፤ በየቀኑ ትንሽ ማንበብ ይበቃል።

## በትንሹ ጀምሩ

በቀን **አሥር ደቂቃ** በማንበብ ይጀምሩ። ልማዱ ሲጠነክር ጊዜውን ቀስ በቀስ ይጨምሩ።

## ቋሚ ሰዓት ይምረጡ

- ጠዋት ከቁርስ በፊት
- ማታ ከመተኛት በፊት
- በትራንስፖርት ላይ ሳሉ

## የሚወዱትን መጽሐፍ ምረጡ

መጽሐፉ ካልተመቻችሁ ተውት። ማንበብ ደስታ እንጂ ቅጣት መሆን የለበትም።`],
  ['dawit', 'Technology', 'Five habits of developers who ship',
    'programming, career, productivity',
    `Shipping software is a habit, not a talent. These five habits show up again and again in people who deliver.

## Write it down

Keep a short **daily log**: what you did, what is blocked, what is next. It takes two minutes and saves hours.

## Make the change small

\`\`\`js
// one small, reviewable change
function total(items) {
  return items.reduce((sum, i) => sum + i.price, 0);
}
\`\`\`

Small pull requests are reviewed faster and break less.

## Test the boring parts

Most bugs hide in the parts nobody thinks about: empty lists, missing values, time zones.

## Ask early

If you are stuck for more than 30 minutes, ask. See [the MDN docs](https://developer.mozilla.org) first, then a teammate.

## Rest

Tired developers write bugs. Take your lunch break.`],
  ['dawit', 'Technology', 'Why your website feels slow (and what to do about it)',
    'web, performance, javascript',
    `Visitors leave when a page takes more than a few seconds. Most slow sites share the same three problems.

## Images that are too big

A phone photo can be 5 MB. Resize it to the size it is shown at and use **WebP** where you can.

## Too much JavaScript

Every library is code your visitor must download and run. Remove what you do not use.

## No caching

Tell the browser to keep files that do not change. Returning visitors then load the page almost instantly.

1. Measure first
2. Fix the biggest problem
3. Measure again`],
  ['selam', 'Health', 'Drinking enough water: myths and facts',
    'health, nutrition',
    `You have probably heard that everyone needs eight glasses of water a day. The truth is more relaxed.

## What actually matters

Your body needs water, but **food and other drinks count too**. Thirst is a reliable guide for most healthy adults.

## Signs you may need more

- dark yellow urine
- headaches in hot weather
- a dry mouth

## A simple habit

Keep a bottle on your desk and drink when you are thirsty. If you are exercising or it is very hot, drink a little more.`],
  ['dawit', 'Business', 'A beginner\'s guide to pricing your service',
    'business, freelancing, pricing',
    `Pricing is where most new freelancers struggle. Charge too little and you burn out; charge too much and nobody calls.

## Know your costs

Add up your monthly expenses, taxes and the time you will not be able to bill. That is your **minimum**.

## Charge for value

Ask what the work is worth to the client, not just how many hours it takes.

## Raise prices slowly

Every few projects, increase your rate a little. If nobody complains, you were too cheap.`],
  ['selam', 'News', 'University opens a new reading room for students',
    'campus, students, library',
    `The university library has opened a new reading room with 120 seats, free Wi-Fi and extended opening hours during exams.

The room is open from 7:00 to 22:00 on weekdays. Students only need to show their ID at the entrance.

"We wanted a quiet place where anyone can study," said the head librarian. More rooms are planned next year.`],
  ['dawit', 'Technology', 'Getting started with Git in ten minutes',
    'git, programming, beginners',
    `Git remembers every version of your project, so you can experiment without fear.

## The basic loop

\`\`\`bash
git init
git add .
git commit -m "First version"
\`\`\`

## Branches

Create a branch for each idea:

\`\`\`bash
git switch -c my-idea
\`\`\`

When you are happy with it, merge it back. If not, delete the branch and nothing is lost.`],
];

async function ensureUser([full_name, username, role, bio]) {
  const [rows] = await pool.query('SELECT user_id FROM users WHERE username = ?', [username]);
  if (rows.length) return rows[0].user_id;
  const [[r]] = await pool.query('SELECT role_id FROM roles WHERE role_name = ?', [role]);
  const [res] = await pool.query(
    'INSERT INTO users (full_name, username, email, password, role_id, bio, email_verified) VALUES (?,?,?,?,?,?,1)',
    [full_name, username, `${username}@demo.local`, await bcrypt.hash(PASSWORD, 10), r.role_id, bio || null]
  );
  return res.insertId;
}

(async () => {
  await initDB();
  const ids = {};
  for (const p of people) ids[p[1]] = await ensureUser(p);

  const [[{ n }]] = await pool.query("SELECT COUNT(*) AS n FROM posts WHERE user_id IN (?)", [[ids.selam, ids.dawit]]);
  if (n > 0) {
    console.log('Demo articles already exist. Nothing to do.');
    return pool.end();
  }

  const [cats] = await pool.query('SELECT category_id, category_name FROM categories');
  const cat = Object.fromEntries(cats.map((c) => [c.category_name, c.category_id]));
  const postIds = [];
  let day = articles.length + 2;
  for (const [who, category, title, tags, content] of articles) {
    const [r] = await pool.query(
      `INSERT INTO posts (user_id, category_id, title, content, excerpt, word_count, status, published_at, created_at, views)
       VALUES (?,?,?,?,?,?, 'Published', DATE_SUB(NOW(), INTERVAL ? DAY), DATE_SUB(NOW(), INTERVAL ? DAY), ?)`,
      [ids[who], cat[category], title, content, makeExcerpt(content), countWords(content), --day, day + 3, 20 + Math.floor(Math.random() * 200)]
    );
    postIds.push(r.insertId);
    for (const t of parseTags(tags)) {
      await pool.query('INSERT IGNORE INTO tags (tag_name, slug) VALUES (?, ?)', [t.name, t.slug]);
      const [[tag]] = await pool.query('SELECT tag_id FROM tags WHERE slug = ?', [t.slug]);
      await pool.query('INSERT IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)', [r.insertId, tag.tag_id]);
    }
  }
  await pool.query('UPDATE posts SET is_featured = 1 WHERE post_id IN (?)', [[postIds[0], postIds[2]]]);

  for (const pid of postIds) for (const u of ['abel', 'meron', 'hana']) {
    if (Math.random() > 0.4) await pool.query('INSERT IGNORE INTO post_likes (post_id, user_id) VALUES (?, ?)', [pid, ids[u]]);
  }
  await pool.query('INSERT INTO comments (post_id, user_id, comment_text) VALUES (?,?,?)', [postIds[0], ids.abel, 'The active recall tip changed how I prepare. Thank you!']);
  const [c] = await pool.query('INSERT INTO comments (post_id, user_id, comment_text) VALUES (?,?,?)', [postIds[2], ids.meron, 'Great list. Which habit helped you the most?']);
  await pool.query('INSERT INTO comments (post_id, user_id, comment_text, parent_id) VALUES (?,?,?,?)', [postIds[2], ids.dawit, 'Writing things down, without a doubt.', c.insertId]);
  await pool.query("INSERT IGNORE INTO follows (user_id, target_type, target_id) VALUES (?, 'author', ?), (?, 'category', ?)", [ids.abel, ids.selam, ids.abel, cat.Technology]);

  console.log(`Demo data created. Log in with any of: ${people.map((p) => p[1]).join(', ')}  (password ${PASSWORD})`);
  await pool.end();
})().catch((e) => { console.error(e); process.exit(1); });

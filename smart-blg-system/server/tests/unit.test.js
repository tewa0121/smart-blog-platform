process.env.NODE_ENV = 'test';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const assistant = require('../utils/writingAssistant');
const text = require('../utils/text');
const { detectImage } = require('../middleware/uploadMiddleware');
const { inject } = require('../middleware/seo');

// ------------------------------------------------ writing assistant (regressions from the review)
test('"Apply corrections" never breaks URLs', () => {
  const r = assistant.checkGrammar('Read https://example.com now,and www.example.org/a:b too.');
  assert.ok(r.corrected.includes('https://example.com'));
  assert.ok(r.corrected.includes('www.example.org/a:b'));
  assert.ok(!r.corrected.includes('https: //'));
});

test('abbreviations do not trigger capitalisation', () => {
  const r = assistant.checkGrammar('Use tools, e.g. the docs, i.e. the manual, etc. and so on.');
  assert.equal(r.corrected, 'Use tools, e.g. the docs, i.e. the manual, etc. and so on.');
  assert.equal(r.issues.filter((i) => i.type === 'capital').length, 0);
  const r2 = assistant.checkGrammar('He met Dr. smith at 5 p.m. yesterday.');
  assert.ok(r2.corrected.includes('Dr. smith'), 'does not guess after "Dr."');
});

test('real sentence starts are capitalised and common typos fixed', () => {
  const r = assistant.checkGrammar('this is teh first.  it was definately good');
  assert.equal(r.corrected, 'This is the first. It was definitely good.');
  assert.ok(r.issues.some((i) => i.type === 'spelling'));
  assert.ok(r.issues.some((i) => i.type === 'repeated') === false);
});

test('markdown and code are left alone', () => {
  const md = '# title here\n\n- item one\n- item two\n\n```js\nconst a = teh;\n```\n\nText with `teh code` inline.';
  const r = assistant.checkGrammar(md);
  assert.ok(r.corrected.includes('const a = teh;'));
  assert.ok(r.corrected.includes('`teh code`'));
  assert.ok(r.corrected.startsWith('# Title here'));
});

test('Amharic is detected and checked', () => {
  const r = assistant.checkGrammar('ዛሬ ትምህርት ቤት ሄድኩ, ከዚያ ወደ ቤት ተመለስኩ.');
  assert.equal(r.language, 'am');
  assert.ok(r.issues.length >= 2, 'finds Amharic punctuation problems');
  assert.equal(r.corrected, 'ዛሬ ትምህርት ቤት ሄድኩ፣ ከዚያ ወደ ቤት ተመለስኩ።');
  const ok = assistant.checkGrammar('ዛሬ ትምህርት ቤት ሄድኩ። ወደ ቤት ተመለስኩ።');
  assert.equal(ok.issues.length, 0);
  const rep = assistant.checkGrammar('እኔ እኔ ወደ ቤት ሄድኩ።');
  assert.ok(rep.issues.some((i) => i.type === 'repeated'));
  assert.equal(rep.corrected, 'እኔ ወደ ቤት ሄድኩ።');
});

test('Amharic sentences are split on ።', () => {
  assert.equal(assistant.splitSentences('አንድ ነው። ሁለት ነው። ሦስት ነው።').length, 3);
  assert.equal(assistant.splitSentences('See e.g. this one. Then another.').length, 2);
});

test('suggestions: keywords, summary, category by whole word', () => {
  const s = assistant.suggest({ content: 'The company grew its market share. Investment in the market helped the company.' });
  assert.equal(s.keywords[0], 'company');
  assert.equal(s.suggestedCategoryName, 'Business');
  assert.equal(s.language, 'en');
  const none = assistant.suggest({ content: 'We will update the database tomorrow morning for everyone.' });
  assert.equal(none.suggestedCategoryName, null, '"data" must not match inside "update"... or "database"');
  const am = assistant.suggest({ content: 'ተማሪዎች በዩኒቨርሲቲ ትምህርት ይማራሉ። ትምህርት ጠቃሚ ነው።' });
  assert.equal(am.language, 'am');
  assert.equal(am.suggestedCategoryName, 'Education');
  assert.ok(am.keywords.includes('ትምህርት'));
});

// ------------------------------------------------ text helpers
test('markdown -> plain text, excerpt, word count, reading time', () => {
  const md = '# Hello\n\nThis is **bold**, a [link](http://x.y) and `code`.\n\n![img](/uploads/a.png)\n\n- one\n- two';
  assert.equal(text.stripMarkdown(md), 'Hello. This is bold, a link and . one two');
  assert.equal(text.countWords(md), 9);
  const long = 'word '.repeat(200);
  const ex = text.makeExcerpt(long, 50);
  assert.ok(ex.length <= 52 && ex.endsWith('…'));
  assert.equal(text.readingTime(0), 1);
  assert.equal(text.readingTime(401), 3);
  assert.equal(text.countWords('ዛሬ ትምህርት ቤት ሄድኩ።'), 4);
});

test('tags are normalised', () => {
  const tags = text.parseTags('Node JS, node-js,  #Tips , ,x'.concat(',a,b,c,d,e,f,g'));
  assert.equal(tags.length, 8);
  assert.deepEqual(tags.slice(0, 3).map((t) => t.slug), ['node-js', 'tips', 'x']);
  assert.deepEqual(text.parseTags('["A","b"]').map((t) => t.name), ['a', 'b']);
  assert.deepEqual(text.parseTags(undefined), []);
});

// ------------------------------------------------ uploads and SEO
test('image type is detected from the bytes', () => {
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  assert.equal(detectImage(png), 'png');
  assert.equal(detectImage(Buffer.from('ffd8ffe000104a464946000101', 'hex')), 'jpg');
  assert.equal(detectImage(Buffer.from('<html><script>alert(1)</script></html>')), null);
  assert.equal(detectImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);
});

test('link-preview tags are escaped', () => {
  const html = '<html><head><title>Smart Blog</title></head><body></body></html>';
  const out = inject(html, { title: 'A "quoted" <b>title</b>', description: 'd', url: 'http://x/y', image: 'http://x/i.png' });
  assert.ok(out.includes('<title>A &quot;quoted&quot; &lt;b&gt;title&lt;/b&gt;</title>'));
  assert.ok(out.includes('og:image'));
  assert.ok(!out.includes('<b>title</b>'));
});

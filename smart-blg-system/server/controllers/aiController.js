const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { analyzeText, words, sentences } = require('../utils/textAssistant');

const STOP = new Set('this that with from have will your their about which would there these those been were what when where also more than then them they into only some such very just like over'.split(' '));
const CATEGORY_WORDS = {
  Education: ['student', 'school', 'university', 'learning', 'teacher', 'education', 'course', 'study'],
  Technology: ['technology', 'software', 'computer', 'internet', 'digital', 'data', 'information', 'system', 'code', 'artificial'],
  Health: ['health', 'medical', 'disease', 'doctor', 'hospital', 'fitness', 'nutrition', 'mental'],
  News: ['government', 'election', 'announced', 'minister', 'today', 'breaking', 'report'],
  Business: ['business', 'market', 'company', 'finance', 'economy', 'investment', 'customer', 'sales'],
};

// POST /api/ai/grammar { text }
exports.checkGrammar = asyncHandler(async (req, res) => {
  const text = String(req.body.text || '');
  if (!text.trim()) return res.status(400).json({ message: 'Text is required.' });
  if (text.length > 100000) return res.status(400).json({ message: 'Text is too long to analyze.' });
  res.json(analyzeText(text));
});

// POST /api/ai/suggest { title, content }
exports.suggest = asyncHandler(async (req, res) => {
  const title = String(req.body.title || '');
  const content = String(req.body.content || '');
  if (!content.trim()) return res.status(400).json({ message: 'Content is required.' });
  if (content.length > 100000) return res.status(400).json({ message: 'Content is too long to analyze.' });

  const all = words(content);
  const freq = {};
  all.map((word) => word.toLowerCase())
    .filter((word) => word.length > 3 && !STOP.has(word))
    .forEach((word) => { freq[word] = (freq[word] || 0) + 1; });
  const keywords = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([word]) => word);
  const sents = sentences(content);
  const summary = sents.slice(0, 2).join(' ').slice(0, 250);
  const cap = (word = '') => word.charAt(0).toUpperCase() + word.slice(1);
  const titles = [
    sents[0] ? sents[0].replace(/[.!?።]$/, '').slice(0, 70) : null,
    keywords[0] ? `Everything You Need to Know About ${cap(keywords[0])}` : null,
    keywords[1] ? `${cap(keywords[0])} and ${cap(keywords[1])}: A Complete Guide` : null,
  ].filter(Boolean);

  const lower = `${title} ${content}`.toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const [name, list] of Object.entries(CATEGORY_WORDS)) {
    const score = list.reduce((total, word) => total + (lower.includes(word) ? 1 : 0), 0);
    if (score > bestScore) { best = name; bestScore = score; }
  }
  let category = null;
  if (best) {
    const [rows] = await pool.query('SELECT * FROM categories WHERE category_name = ?', [best]);
    category = rows[0] || null;
  }

  res.json({
    summary,
    keywords,
    titleSuggestions: titles,
    suggestedCategory: category,
    readingTimeMinutes: Math.max(1, Math.ceil(all.length / 200)),
    wordCount: all.length,
    assistantType: 'rule-based',
  });
});

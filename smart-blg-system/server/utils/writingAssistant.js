// A rule-based writing assistant (no external AI model).
// It checks spelling of common mistakes, punctuation, spacing and structure for
// English and Amharic, and extracts keywords / summaries. Everything is
// deterministic so it can be tested.

const ETHIOPIC = '\u1200-\u137F';
const hasEthiopic = (s) => new RegExp(`[${ETHIOPIC}]`).test(s);

const TYPOS = {
  teh: 'the', recieve: 'receive', definately: 'definitely', adress: 'address', seperate: 'separate',
  occured: 'occurred', wich: 'which', becuase: 'because', untill: 'until', thier: 'their',
  goverment: 'government', enviroment: 'environment', accomodate: 'accommodate', acheive: 'achieve',
  alot: 'a lot', beleive: 'believe', calender: 'calendar', collegue: 'colleague', commited: 'committed',
  concious: 'conscious', embarass: 'embarrass', existance: 'existence', foriegn: 'foreign',
  freind: 'friend', gaurd: 'guard', happend: 'happened', immediatly: 'immediately', independant: 'independent',
  knowlege: 'knowledge', liason: 'liaison', neccessary: 'necessary', noticable: 'noticeable',
  occurence: 'occurrence', perseverence: 'perseverance', priviledge: 'privilege', publically: 'publicly',
  recomend: 'recommend', refered: 'referred', relevent: 'relevant', succesful: 'successful',
  tommorow: 'tomorrow', truely: 'truly', wierd: 'weird', writting: 'writing', writen: 'written',
};

const ABBREVIATIONS = new Set([
  'e.g.', 'i.e.', 'etc.', 'vs.', 'mr.', 'mrs.', 'ms.', 'dr.', 'prof.', 'st.', 'no.', 'approx.', 'inc.',
  'ltd.', 'jr.', 'sr.', 'a.m.', 'p.m.', 'fig.', 'cf.', 'al.', 'est.', 'dept.', 'u.s.', 'u.k.',
]);

const STOP_EN = new Set(('this that with from have will your their about which would there these those been were what when where also ' +
  'more than then them they into only some such very just like over after before because while being does doing each other ' +
  'should could might must many much most make made your yours ours here every without within between through').split(' '));
const STOP_AM = new Set(('እና ነው ናቸው ነበር አለ ያለ ላይ ውስጥ ወደ ጋር ግን ወይም እንደ ይህ ይህን ይህች እነዚህ ያ ዛሬ ሁሉ ብዙ ጥቂት ከዚህ ከዚያ በዚህ በዚያ ስለ እንዲሁ ደግሞ ነገር ነገሮች ናት').split(' '));

const CATEGORY_WORDS = {
  Education: ['student', 'school', 'university', 'learning', 'teacher', 'education', 'course', 'study', 'ተማሪ', 'ትምህርት', 'ዩኒቨርሲቲ', 'መምህር', 'ት/ቤት'],
  Technology: ['technology', 'software', 'computer', 'internet', 'digital', 'data', 'code', 'artificial', 'ቴክኖሎጂ', 'ኮምፒውተር', 'በይነመረብ', 'ሶፍትዌር', 'ዲጂታል'],
  Health: ['health', 'medical', 'disease', 'doctor', 'hospital', 'fitness', 'nutrition', 'mental', 'ጤና', 'ሕክምና', 'ሐኪም', 'ሆስፒታል', 'በሽታ'],
  News: ['government', 'election', 'announced', 'minister', 'today', 'breaking', 'report', 'ዜና', 'መንግሥት', 'ምርጫ', 'ሚኒስትር', 'አስታወቀ'],
  Business: ['business', 'market', 'company', 'finance', 'economy', 'investment', 'customer', 'sales', 'ንግድ', 'ገበያ', 'ኩባንያ', 'ኢኮኖሚ', 'ኢንቨስትመንት', 'ደንበኛ'],
};

// ---------- protecting things that must not be touched ----------

// URLs, e-mail addresses, code and markdown links are replaced by placeholders
// before any rule runs, and put back afterwards.
function protect(text) {
  const saved = [];
  const hold = (m) => { saved.push(m); return `\u0001${saved.length - 1}\u0002`; };
  const safe = text
    .replace(/```[\s\S]*?```/g, hold)
    .replace(/`[^`\n]*`/g, hold)
    .replace(/!?\[[^\]\n]*\]\([^)\n]*\)/g, hold)
    .replace(/\bhttps?:\/\/[^\s)]+/gi, hold)
    .replace(/\bwww\.[^\s)]+/gi, hold)
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, hold);
  const restore = (s) => s.replace(/\u0001(\d+)\u0002/g, (_, i) => saved[Number(i)]);
  return { safe, restore };
}

const PH = '\u0001\\d+\u0002';

// Lines that are markdown structure rather than prose
const isProseLine = (line) => line.trim() && !/^\s*(#{1,6}\s|[-*+]\s|\d+\.\s|>|\||```)/.test(line) && !/^\s*(\u0001\d+\u0002\s*)+$/.test(line);
const stripLinePrefix = (line) => line.replace(/^\s*(#{1,6}\s+|[-*+]\s+|\d+\.\s+|>\s*)/, '');

// ---------- sentences and words ----------

const wordRe = /[\p{L}\p{N}][\p{L}\p{N}'’]*/gu;
const words = (t) => t.match(wordRe) || [];

function isAbbreviation(tokenWithDot) {
  const t = tokenWithDot.toLowerCase();
  if (ABBREVIATIONS.has(t)) return true;
  if (/^\p{L}\.$/u.test(tokenWithDot)) return true;           // initials: "J."
  if (/^(\p{L}\.){2,}$/u.test(tokenWithDot)) return true;     // "U.S.", "e.g."
  return false;
}

// Splits text into sentences, ignoring dots that belong to abbreviations.
function splitSentences(text) {
  const out = [];
  let start = 0;
  const re = /([.!?።፧]+)(["')\]]*)(\s+|$)/g;
  let m;
  while ((m = re.exec(text))) {
    const end = m.index + m[1].length + m[2].length;
    if (m[1] === '.' ) {
      const before = text.slice(start, m.index + 1).match(/(\S+)$/);
      if (before && isAbbreviation(before[1])) continue;
    }
    const s = text.slice(start, end).trim();
    if (s) out.push(s);
    start = m.index + m[0].length;
  }
  const rest = text.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

// ---------- grammar check ----------

function matchCase(from, to) {
  if (from === from.toUpperCase() && from.length > 1) return to.toUpperCase();
  if (from[0] === from[0].toUpperCase()) return to[0].toUpperCase() + to.slice(1);
  return to;
}

const REPEAT = /(?<![\p{L}\p{N}'’])(\p{L}+)([ \t]+)\1(?![\p{L}\p{N}'’])/giu;
const ALLOWED_REPEATS = new Set(['had', 'that']);

function checkGrammar(rawText) {
  const text = String(rawText || '').replace(/\r\n/g, '\n');
  const language = hasEthiopic(text) && (text.match(new RegExp(`[${ETHIOPIC}]`, 'g')) || []).length > text.replace(/\s/g, '').length * 0.3 ? 'am' : 'en';
  const { safe, restore } = protect(text);
  const issues = [];
  const add = (type, message) => issues.push({ type, message });
  const show = (s) => restore(s).slice(0, 40);

  // spacing
  if (/\S {2,}\S/.test(safe)) add('spacing', 'Multiple spaces found');
  if (/[ \t]+([,.;:!?፣፤።፧])/.test(safe.replace(/\.\.\./g, ''))) add('spacing', 'Space before punctuation');

  // repeated words
  for (const m of safe.matchAll(REPEAT)) {
    if (!ALLOWED_REPEATS.has(m[1].toLowerCase())) add('repeated', `Repeated word: "${m[0].replace(/\s+/g, ' ')}"`);
  }

  // common spelling mistakes (English)
  for (const [bad, good] of Object.entries(TYPOS)) {
    if (new RegExp(`(?<![\\p{L}])${bad}(?![\\p{L}])`, 'iu').test(safe)) add('spelling', `"${bad}" → "${good}"`);
  }

  // missing space after , ; :
  if (/[,;]\p{L}|\p{L}:\p{L}/u.test(safe.replace(new RegExp(PH, 'g'), ''))) add('spacing', 'Missing space after punctuation');

  // Amharic punctuation
  if (language === 'am') {
    if (new RegExp(`[${ETHIOPIC}]\\.(\\s|$)`).test(safe)) add('punctuation', 'Use the Ethiopic full stop "።" instead of "."');
    if (new RegExp(`[${ETHIOPIC}],`).test(safe)) add('punctuation', 'Use the Ethiopic comma "፣" instead of ","');
    if (new RegExp(`[${ETHIOPIC}];`).test(safe)) add('punctuation', 'Use the Ethiopic semicolon "፤" instead of ";"');
    if (new RegExp(`[።፣፤](?=[${ETHIOPIC}])`).test(safe)) add('spacing', 'Missing space after Ethiopic punctuation');
  }

  // per-paragraph checks: capitals, long sentences, ending
  const lines = safe.split('\n');
  for (const line of lines.filter(isProseLine)) {
    for (const s of splitSentences(stripLinePrefix(line))) {
      if (/^\p{Ll}/u.test(s) && !/^\p{Ll}[\p{L}]*\./u.test(s) && !new RegExp(`^[${ETHIOPIC}]`).test(s))
        add('capital', `Sentence should start with a capital: "${show(s)}..."`);
      if (words(s.replace(new RegExp(PH, 'g'), '')).length > 35) add('long', `Very long sentence: "${show(s)}..."`);
    }
  }
  const prose = lines.filter(isProseLine);
  const last = prose.length ? stripLinePrefix(prose[prose.length - 1]).trim() : '';
  const lastIsLastLine = lines.filter((l) => l.trim()).pop() === prose[prose.length - 1];
  if (last && lastIsLastLine && !/[.!?።፧"')\]]\s*$/.test(last) && !new RegExp(`${PH}$`).test(last))
    add('ending', 'Text does not end with punctuation');

  return { issues, corrected: restore(fixText(safe, language)), wordCount: words(restore(safe).replace(/https?:\/\/\S+/g, '')).length, language };
}

function fixText(safe, language) {
  let fixed = safe;
  fixed = fixed.replace(/(\S) {2,}(?=\S)/g, '$1 ');                                   // multiple spaces inside lines
  fixed = fixed.replace(/[ \t]+([,;:!?፣፤።፧])/g, '$1').replace(/[ \t]+\.(?!\.)/g, '.');  // space before punctuation
  fixed = fixed.replace(REPEAT, (m, w) => (ALLOWED_REPEATS.has(w.toLowerCase()) ? m : w));
  for (const [bad, good] of Object.entries(TYPOS)) {
    fixed = fixed.replace(new RegExp(`(?<![\\p{L}])${bad}(?![\\p{L}])`, 'giu'), (m) => matchCase(m, good));
  }
  fixed = fixed.replace(/([,;])(?=\p{L})/gu, '$1 ').replace(/(?<=\p{L}):(?=\p{L})/gu, ': ');

  if (language === 'am') {
    const E = `[${ETHIOPIC}]`;
    fixed = fixed.replace(new RegExp(`(${E})\\.(?=\\s|$)`, 'g'), '$1።')
      .replace(new RegExp(`(${E}),`, 'g'), '$1፣')
      .replace(new RegExp(`(${E});`, 'g'), '$1፤')
      .replace(new RegExp(`([።፣፤])(?=${E})`, 'g'), '$1 ');
  }

  // Capitalise sentence starts, but never after an abbreviation such as "e.g."
  fixed = fixed.replace(/(^|\n)(\s*(?:#{1,6}\s+|[-*+]\s+|\d+\.\s+|>\s*)?)(\p{Ll})/gu, (m, a, b, c) => a + b + c.toUpperCase());
  fixed = fixed.replace(/(\S+)([.!?])(\s+)(\p{Ll})/gu, (m, word, p, sp, c) => {
    if (p === '.' && isAbbreviation(`${word}.`)) return m;
    if (new RegExp(`^${PH}$`).test(word)) return m;
    return `${word}${p}${sp}${c.toUpperCase()}`;
  });

  // Final punctuation on the last prose line
  const lines = fixed.replace(/\s+$/, '').split('\n');
  const li = lines.length - 1;
  if (li >= 0 && isProseLine(lines[li]) && !new RegExp(`(^|\\s)${PH}$`).test(lines[li].trim()) && !/[.!?።፧"')\]]\s*$/.test(lines[li])) {
    lines[li] = `${lines[li].replace(/[\s,;:፣፤]+$/, '')}${new RegExp(`${E_END}`).test(lines[li]) ? '።' : '.'}`;
  }
  return lines.join('\n') + (fixed.endsWith('\n') ? '\n' : '');
}
const E_END = `[${ETHIOPIC}]$`;

// ---------- suggestions ----------

const cap = (w = '') => w.charAt(0).toUpperCase() + w.slice(1);

function cutAtWord(s, max) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max * 0.6)).replace(/[\s,;:፣፤]+$/, '');
}

function suggest({ title = '', content = '' }, categoryNames = Object.keys(CATEGORY_WORDS)) {
  const { safe } = protect(String(content));
  const plain = safe
    .replace(new RegExp(PH, 'g'), ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/[*_~>#|]/g, ' ');
  const language = hasEthiopic(plain) ? 'am' : 'en';
  const all = words(plain);

  const freq = {};
  for (const w of all.map((x) => x.toLowerCase())) {
    const eth = hasEthiopic(w);
    if (w.length < (eth ? 3 : 4) || /^\d+$/.test(w)) continue;
    if (STOP_EN.has(w) || STOP_AM.has(w)) continue;
    freq[w] = (freq[w] || 0) + 1;
  }
  const keywords = Object.entries(freq)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([w]) => w);

  const sents = splitSentences(plain.replace(/\s+/g, ' ').trim());
  let summary = '';
  for (const s of sents.slice(0, 2)) {
    if ((summary + ' ' + s).trim().length > 250) break;
    summary = `${summary} ${s}`.trim();
  }
  if (!summary && sents[0]) summary = cutAtWord(sents[0], 250);

  const first = sents[0] ? cutAtWord(sents[0].replace(/[.!?።፧]+$/, ''), 70) : null;
  const titles = (language === 'am'
    ? [first, keywords[0] ? `ስለ ${keywords[0]} ማወቅ ያለብዎት` : null, keywords[1] ? `${keywords[0]} እና ${keywords[1]}፦ አጭር መመሪያ` : null]
    : [first, keywords[0] ? `Everything You Need to Know About ${cap(keywords[0])}` : null,
       keywords[1] ? `${cap(keywords[0])} and ${cap(keywords[1])}: A Complete Guide` : null]
  ).filter(Boolean);

  // category suggestion by whole-word matches (not substrings)
  const tokens = new Set(words(`${title} ${plain}`).map((w) => w.toLowerCase()));
  let best = null;
  let bestScore = 0;
  for (const [name, list] of Object.entries(CATEGORY_WORDS)) {
    if (!categoryNames.includes(name)) continue;
    const score = list.reduce((s, w) => {
      const eth = hasEthiopic(w);
      const hit = eth ? [...tokens].some((t) => t.includes(w)) : tokens.has(w) || tokens.has(`${w}s`);
      return s + (hit ? 1 : 0);
    }, 0);
    if (score > bestScore) { best = name; bestScore = score; }
  }

  return {
    summary,
    keywords,
    titleSuggestions: titles,
    suggestedCategoryName: best,
    readingTimeMinutes: Math.max(1, Math.ceil(all.length / 200)),
    wordCount: all.length,
    language,
  };
}

module.exports = { checkGrammar, suggest, splitSentences, protect, isAbbreviation };

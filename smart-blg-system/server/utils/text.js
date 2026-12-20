// Helpers for turning Markdown into plain text, excerpts and reading times.

const ETHIOPIC = /[ሀ-፿]/;

function stripMarkdown(md = '') {
  return String(md)
    .replace(/```[\s\S]*?```/g, ' ')            // fenced code
    .replace(/`[^`]*`/g, ' ')                   // inline code
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')      // images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')    // links -> text
    .replace(/<[^>]+>/g, ' ')                   // raw html
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+(.+?)[ \t]*$/gm, (m, t) => (/[.!?።:]$/.test(t) ? t : `${t}.`)) // headings read as sentences
    .replace(/^\s{0,3}>\s?/gm, '')              // quotes
    .replace(/^\s*([-*+]|\d+\.)\s+/gm, '')      // list markers
    .replace(/(\*\*|__|\*|_|~~)/g, '')          // emphasis
    .replace(/^\s*([-*_]\s*){3,}$/gm, ' ')      // rules
    .replace(/\s+/g, ' ')
    .trim();
}

function countWords(md = '') {
  return (stripMarkdown(md).match(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu) || []).length;
}

function makeExcerpt(md = '', max = 220) {
  const plain = stripMarkdown(md);
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > max * 0.6 ? lastSpace : max).replace(/[\s,;:፣፤]+$/, '')}…`;
}

const readingTime = (wordCount) => Math.max(1, Math.ceil((wordCount || 0) / 200));

// "Node JS, node-js,  Tips" -> ['node-js', 'tips']; max 8 tags of up to 30 chars.
function parseTags(input) {
  let raw = input;
  if (typeof raw === 'string') {
    try { const j = JSON.parse(raw); if (Array.isArray(j)) raw = j; } catch { /* comma list */ }
  }
  if (typeof raw === 'string') raw = raw.split(',');
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const t of raw) {
    const name = String(t).trim().replace(/^#/, '').replace(/\s+/g, ' ').slice(0, 30);
    const slug = slugify(name);
    if (!name || !slug || seen.has(slug)) continue;
    seen.add(slug);
    out.push({ name: name.toLowerCase(), slug });
    if (out.length === 8) break;
  }
  return out;
}

const slugify = (s) =>
  String(s).toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40);

const hasEthiopic = (s) => ETHIOPIC.test(s);

module.exports = { stripMarkdown, countWords, makeExcerpt, readingTime, parseTags, slugify, hasEthiopic };

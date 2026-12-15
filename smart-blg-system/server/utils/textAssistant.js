const TYPOS = {
  teh: 'the', recieve: 'receive', definately: 'definitely', adress: 'address',
  seperate: 'separate', occured: 'occurred', wich: 'which', becuase: 'because',
  untill: 'until', thier: 'their', goverment: 'government', enviroment: 'environment',
};

const ABBREVIATIONS = /\b(?:e\.g|i\.e|etc|vs|mr|mrs|dr|prof)\./gi;
const words = (text) => text.match(/[\p{L}']+/gu) || [];

function sentences(text) {
  const abbreviations = [];
  const protectedText = text.replace(ABBREVIATIONS, (value) => {
    const token = `__ABBR_${abbreviations.length}__`;
    abbreviations.push(value);
    return token;
  });
  return protectedText.split(/(?<=[.!?።])\s+/)
    .map((part) => part.replace(/__ABBR_(\d+)__/g, (_, index) => abbreviations[Number(index)]).trim())
    .filter(Boolean);
}

function analyzeText(input) {
  const text = String(input || '');
  const issues = [];
  if (/ {2,}/.test(text)) issues.push({ type: 'spacing', message: 'Multiple spaces found' });
  (text.match(/\b(\w+)\s+\1\b/gi) || []).forEach((match) =>
    issues.push({ type: 'repeated', message: `Repeated word: "${match}"` })
  );
  Object.keys(TYPOS).forEach((typo) => {
    if (new RegExp(`\\b${typo}\\b`, 'i').test(text))
      issues.push({ type: 'spelling', message: `"${typo}" → "${TYPOS[typo]}"` });
  });
  sentences(text).forEach((sentence) => {
    if (/^[a-z]/.test(sentence) && !/^(?:e\.g|i\.e|etc|vs)\./i.test(sentence))
      issues.push({ type: 'capital', message: `Sentence should start with a capital: "${sentence.slice(0, 30)}..."` });
    if (words(sentence).length > 35)
      issues.push({ type: 'long', message: `Very long sentence: "${sentence.slice(0, 40)}..."` });
  });
  const withoutUrls = text.replace(/https?:\/\/[^\s)]+/gi, '');
  if (/[,;:][^\s\d]/.test(withoutUrls)) issues.push({ type: 'spacing', message: 'Missing space after punctuation' });
  if (!/[.!?።]\s*$/.test(text.trim())) issues.push({ type: 'ending', message: 'Text does not end with punctuation' });

  let corrected = text.replace(/ {2,}/g, ' ').replace(/\b(\w+)\s+\1\b/gi, '$1');
  Object.keys(TYPOS).forEach((typo) => {
    corrected = corrected.replace(new RegExp(`\\b${typo}\\b`, 'gi'), TYPOS[typo]);
  });

  const urls = [];
  corrected = corrected.replace(/https?:\/\/[^\s)]+/gi, (url) => {
    const token = `__SMARTBLOG_URL_${urls.length}__`;
    urls.push(url);
    return token;
  });
  corrected = corrected.replace(/([,;:])(?=[^\s\d])/g, '$1 ');
  corrected = corrected.replace(/(^|[.!?።]\s+)([a-z])/g, (match, separator, letter, offset, source) => {
    if (offset === 0 && /^(?:e\.g|i\.e|etc|vs)\./i.test(source)) return match;
    const prefix = source.slice(0, offset + separator.length);
    if (/\b(?:e\.g|i\.e|etc|vs|mr|mrs|dr|prof)\.\s$/i.test(prefix)) return match;
    return separator + letter.toUpperCase();
  });
  corrected = corrected.replace(/__SMARTBLOG_URL_(\d+)__/g, (_, index) => urls[Number(index)]);

  if (!/[.!?።]\s*$/.test(corrected.trim())) {
    corrected = corrected.trim() + (/[\u1200-\u137f]/.test(corrected) ? '።' : '.');
  }

  return {
    issues,
    corrected,
    wordCount: words(text).length,
    assistantType: 'rule-based',
    languageNote: 'English spelling rules are limited to the included dictionary. General spacing and punctuation checks also work with Amharic text; this is not full Amharic grammar analysis.',
  };
}

module.exports = { analyzeText, words, sentences };

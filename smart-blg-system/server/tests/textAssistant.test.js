const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeText, words, sentences } = require('../utils/textAssistant');

test('correction preserves URLs and does not insert spaces after URL colons', () => {
  const input = 'Visit https://example.com and read teh guide.';
  const result = analyzeText(input);
  assert.match(result.corrected, /https:\/\/example\.com/);
  assert.doesNotMatch(result.corrected, /https: \/\/example/);
  assert.match(result.corrected, /the guide/);
});

test('correction does not capitalize after common abbreviations', () => {
  const input = 'This is useful, e.g. the docs explain it.';
  const result = analyzeText(input);
  assert.equal(result.corrected, input);
  assert.equal(sentences(input).length, 1);
});

test('word counting recognizes Ethiopic-script words', () => {
  const input = 'ይህ የአማርኛ ጽሑፍ ነው።';
  assert.equal(words(input).length, 4);
  const result = analyzeText(input);
  assert.equal(result.wordCount, 4);
  assert.equal(result.corrected, input);
});

test('corrects repeated words and known spelling errors', () => {
  const result = analyzeText('This is teh teh best guide');
  assert.match(result.corrected, /the best guide/);
  assert.doesNotMatch(result.corrected, /teh/);
});

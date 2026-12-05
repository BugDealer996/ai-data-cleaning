const test = require('node:test');
const assert = require('node:assert/strict');
const tokenizer = require('../extension/src/shared/tokenizer.js');
const sites = require('../extension/src/shared/sites.js');
const storage = require('../extension/src/shared/storage.js');

test('estimateTokens handles empty input', () => {
  assert.equal(tokenizer.estimateTokens(''), 0);
  assert.equal(tokenizer.estimateTokens(null), 0);
});

test('estimateTokens weights CJK higher than Latin', () => {
  assert.ok(tokenizer.estimateTokens('你好世界') > tokenizer.estimateTokens('abcd'));
});

test('estimateSaving returns non-negative numbers', () => {
  const result = tokenizer.estimateSaving(
    '你好\u200b\u200b，这是长文本 '.repeat(5),
    '你好，这是长文本'.repeat(5)
  );
  assert.ok(result.beforeTokens >= result.afterTokens);
  assert.ok(result.savedTokens >= 0);
  assert.ok(result.savedPercent >= 0 && result.savedPercent <= 100);
});

test('sites.match recognizes supported AI hosts', () => {
  assert.equal(sites.match('https://chat.deepseek.com/a/chat/s/abc12345').id, 'deepseek');
  assert.equal(sites.match('https://chatgpt.com/c/0123456789').id, 'chatgpt');
  assert.equal(sites.match('https://gemini.google.com/app/abcdefgh').id, 'gemini');
  assert.equal(sites.match('https://example.com'), null);
});

test('conversationId extracts or falls back correctly', () => {
  assert.equal(sites.conversationId('https://chat.deepseek.com/a/chat/s/abc12345'), 'abc12345');
  assert.equal(sites.conversationId('https://chatgpt.com/c/0123456789'), '0123456789');
  assert.equal(sites.conversationId('https://chatgpt.com/'), 'default');
});

test('groupedHistory separates sites and conversations', () => {
  const base = { afterTokens: 30, savedTokens: 70, savedPercent: 70, timestamp: 1 };
  const groups = storage.groupedHistory([
    { ...base, siteId: 'deepseek', siteName: 'DeepSeek', conversationId: 'chatA', beforeTokens: 100 },
    { ...base, siteId: 'deepseek', siteName: 'DeepSeek', conversationId: 'chatA', beforeTokens: 100 },
    { ...base, siteId: 'gemini', siteName: 'Gemini', conversationId: 'chatB', beforeTokens: 100 }
  ]);
  assert.equal(groups.length, 2);
  const deepseek = groups.find((g) => g.siteId === 'deepseek');
  assert.equal(deepseek.records.length, 2);
  assert.equal(deepseek.savedTokens, 140);
  assert.equal(groups.find((g) => g.siteId === 'gemini').savedPercent, 70);
});

test('totals sums all records', () => {
  const total = storage.totals([
    { beforeTokens: 100, afterTokens: 60, savedTokens: 40 },
    { beforeTokens: 50, afterTokens: 30, savedTokens: 20 }
  ]);
  assert.equal(total.count, 2);
  assert.equal(total.savedTokens, 60);
  assert.equal(total.beforeTokens, 150);
});

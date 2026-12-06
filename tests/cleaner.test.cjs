const test = require('node:test');
const assert = require('node:assert/strict');
const cleaner = require('../extension/src/shared/cleaner.js');

test('cleanText removes zero-width characters and BOM', () => {
  const raw = '\uFEFF你好\u200b世界\u200c！\u00ad';
  assert.equal(cleaner.cleanText(raw), '你好世界！');
});

test('cleanText normalizes exotic spaces and line separators', () => {
  const raw = 'a\u00a0b\u2028c\u3000d';
  assert.equal(cleaner.cleanText(raw), 'a b\nc d');
});

test('cleanText merges repeated blank lines and trims trailing spaces', () => {
  const raw = '第一行   \n\n\n\n第二行\t\n\n\n';
  assert.equal(cleaner.cleanText(raw), '第一行\n\n第二行');
});

test('cleanText strips HTML when it is obvious HTML', () => {
  const raw = '<div class="x"><p>你好</p><p>世界</p></div>';
  assert.equal(cleaner.cleanText(raw), '你好\n世界');
});

test('cleanText keeps angle brackets in ordinary code', () => {
  const raw = 'if (a < b) { return a; }';
  assert.equal(cleaner.cleanText(raw), raw);
});

test('htmlToText fallback removes tags, scripts and entities', () => {
  const html = '<style>.x{}</style><div>A&nbsp;B<br>C</div><script>alert(1)</script>';
  const out = cleaner.htmlToText(html);
  assert.ok(out.includes('A B'));
  assert.ok(out.includes('C'));
  assert.ok(!out.includes('alert'));
  assert.ok(!out.includes('<'));
});

test('fromClipboard prefers plain text and falls back to HTML', () => {
  const plain = { getData: (type) => (type === 'text/plain' ? '  干净文字  ' : '<p>网页文字</p>') };
  assert.deepEqual(cleaner.fromClipboard(plain), { text: '  干净文字  ', source: 'plain' });

  const htmlOnly = { getData: (type) => (type === 'text/html' ? '<p>网页文字</p>' : '') };
  const result = cleaner.fromClipboard(htmlOnly);
  assert.equal(result.source, 'html');
  assert.ok(result.text.includes('网页文字'));
  assert.ok(!result.text.includes('<p>'));
});

test('fromClipboard returns null when nothing usable exists', () => {
  assert.equal(cleaner.fromClipboard({ getData: () => '' }), null);
  assert.equal(cleaner.fromClipboard(null), null);
});

test('diffStats reports removed characters and percentage', () => {
  const stats = cleaner.diffStats('abcde', 'abc');
  assert.equal(stats.beforeChars, 5);
  assert.equal(stats.afterChars, 3);
  assert.equal(stats.removedChars, 2);
  assert.equal(stats.removedPercent, 40);
});

test('inspectChanges stores counts and numeric spots, never source text', () => {
  const raw = 'ab\u200bcd   \n\n\n<div>hi</div>';
  const info = cleaner.inspectChanges(raw);
  assert.equal(info.counts.zeroWidth, 1);
  assert.equal(info.counts.trailingSpaces, 1);
  assert.equal(info.counts.blankLines, 1);
  assert.equal(info.counts.htmlTags, 2);
  assert.ok(info.spots.length > 0);
  assert.ok(info.spots.every((spot) => spot.length === 3 && typeof spot[1] === 'number' && typeof spot[2] === 'number'));
  assert.ok(!JSON.stringify(info).includes('\u200b'));
});

test('safe compression collapses long spaces but keeps code intact', () => {
  assert.equal(cleaner.cleanText('你好   世界'), '你好 世界');
  const code = 'def f():\n    return "a   b"';
  assert.equal(cleaner.cleanText(code), code);
});

test('safe compression strips Markdown presentation marks', () => {
  assert.equal(cleaner.cleanText('# 标题\n**粗体**和`代码`'), '标题\n粗体和代码');
});

test('safe compression removes URL tracking params', () => {
  const raw = '打开 https://example.com/a?utm_source=x&id=1#top 看';
  assert.equal(cleaner.cleanText(raw), '打开 https://example.com/a?id=1#top 看');
});

test('safe compression removes repeated page furniture', () => {
  const raw = [
    'AIP402TC Coursework', 'Body one', '1',
    '',
    'AIP402TC Coursework', 'Body two', '2',
    '',
    'AIP402TC Coursework', 'Body three', '3'
  ].join('\n');
  const out = cleaner.cleanText(raw);
  assert.ok(out.includes('Body one'));
  assert.ok(out.includes('Body two'));
  assert.ok(out.includes('Body three'));
  assert.equal((out.match(/AIP402TC Coursework/g) || []).length, 1);
  assert.ok(!/^\d{1,4}$/m.test(out));
});

test('inspectChanges counts safe-compression noise', () => {
  const info = cleaner.inspectChanges('# 标题 **粗** https://x.com/?utm_source=a&id=1');
  assert.equal(info.counts.markdown, 2);
  assert.equal(info.counts.urlParams, 1);
  assert.ok(info.spots.length > 0);
});

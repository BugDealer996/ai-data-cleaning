const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

// Minimal localStorage stand-in so the real storage module can be loaded in
// Node. No chrome object -> backend() picks localStorage.
global.localStorage = {
  _data: {},
  getItem(key) { return Object.prototype.hasOwnProperty.call(this._data, key) ? this._data[key] : null; },
  setItem(key, value) { this._data[key] = String(value); },
  removeItem(key) { delete this._data[key]; },
  clear() { this._data = {}; }
};

const storage = require(path.join(__dirname, '..', 'extension', 'src', 'shared', 'storage.js'));

function rec(name, savedTokens) {
  return {
    source: 'upload', siteId: 'deepseek', siteName: 'DeepSeek',
    conversationId: 'abc12345', savedTokens: savedTokens,
    removedChars: savedTokens ? savedTokens * 3 : 0,
    fileName: name, details: { blankLines: savedTokens }, spots: []
  };
}

test('concurrent addRecord calls never overwrite each other', async () => {
  await storage.clearHistory();
  await Promise.all([rec('a.txt', 7), rec('b.txt', 11), rec('c.txt', 19)].map(r => storage.addRecord(r)));
  const history = await storage.getHistory();
  assert.equal(history.length, 3, 'all three records survive');
  assert.deepEqual(
    history.map(r => r.fileName).sort(),
    ['a.txt', 'b.txt', 'c.txt']
  );
});

test('identical cleanup fired twice in one picker burst is recorded once', async () => {
  await storage.clearHistory();
  await storage.addRecord(rec('same.txt', 9));
  await storage.addRecord(rec('same.txt', 9));
  const history = await storage.getHistory();
  assert.equal(history.length, 1, 'duplicate burst collapsed');
});

test('zero-saving cleanups are recorded as completed cleanups', async () => {
  await storage.clearHistory();
  const result = await storage.addRecord(rec('nothing.txt', 0));
  const history = await storage.getHistory();
  assert.ok(result, 'zero-saving cleanup still produces a record');
  assert.equal(history.length, 1);
  assert.equal(history[0].savedTokens, 0);
  assert.equal(history[0].raw, undefined, 'no original text is stored');
  assert.equal(history[0].cleaned, undefined, 'no cleaned text is stored');
});

test('clearHistory cannot be undone by an already queued add', async () => {
  await storage.clearHistory();
  const pending = storage.addRecord(rec('late.txt', 13));
  await storage.clearHistory();
  await pending;
  const history = await storage.getHistory();
  assert.equal(history.length, 0, 'clear wins over in-flight write');
});

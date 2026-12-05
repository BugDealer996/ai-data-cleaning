'use strict';

var assert = require('node:assert/strict');
var test = require('node:test');
var pako = require('../extension/vendor/pako.min.js');
globalThis.pako = pako;
var parser = require('../extension/src/shared/fileParser.js');

function zip(entries) {
  var chunks = [];
  var central = [];
  var offset = 0;
  Object.keys(entries).forEach(function (name) {
    var nameBytes = Buffer.from(name, 'utf8');
    var data = Buffer.from(entries[name], 'utf8');
    var local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    chunks.push(local, nameBytes, data);

    var cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt32LE(data.length, 20);
    cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(nameBytes.length, 28);
    cd.writeUInt32LE(offset, 42);
    central.push(cd, nameBytes);
    offset += local.length + nameBytes.length + data.length;
  });
  var centralBuf = Buffer.concat(central);
  var end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(entries).length, 8);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([Buffer.concat(chunks), centralBuf, end]));
}

test('extracts text from docx', function () {
  var xml = '<w:document><w:body><w:p><w:r><w:t>Hello &amp; welcome</w:t></w:r></w:p>' +
    '<w:p><w:r><w:t>second line</w:t></w:r></w:p></w:body></w:document>';
  var text = parser.extractDocx(zip({ 'word/document.xml': xml }));
  assert.equal(text, 'Hello & welcome\nsecond line');
});

test('extracts shared strings and rows from xlsx', function () {
  var shared = '<sst><si><t>Name</t></si><si><t>Age</t></si><si><t>Alice</t></si></sst>';
  var sheet = '<worksheet><sheetData>' +
    '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>' +
    '<row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>30</v></c></row>' +
    '</sheetData></worksheet>';
  var text = parser.extractXlsx(zip({
    'xl/sharedStrings.xml': shared,
    'xl/worksheets/sheet1.xml': sheet
  }));
  assert.equal(text, 'Name\tAge\nAlice\t30');
});

test('extracts paragraphs from pptx slides', function () {
  var slide = '<p:sld><p:txBody><a:p><a:r><a:t>Big title</a:t></a:r></a:p>' +
    '<a:p><a:r><a:t>Bullet one</a:t></a:r></a:p></p:txBody></p:sld>';
  var text = parser.extractPptx(zip({ 'ppt/slides/slide1.xml': slide }));
  assert.equal(text, 'Big title\nBullet one');
});

test('extracts plain text and strips html', function () {
  var enc = new TextEncoder();
  assert.equal(parser.extractText(enc.encode('hello\nworld')), 'hello\nworld');
  assert.equal(parser.extractText(enc.encode('<p>hello</p>')).trim(), 'hello');
});

test('keeps source code angle brackets intact', function () {
  var enc = new TextEncoder();
  var code = '#include <iostream>\nint main() { return 0; }\n';
  assert.equal(parser.extractText(enc.encode(code)), code);
});

test('any text file is supported', function () {
  ['.txt', '.md', '.json', '.csv', '.log', '.yaml', '.py', '.cpp', '.go', '.tsx', '.html', '.pdf', '.docx', '.xlsx', '.pptx'].forEach(function (e) {
    assert.equal(parser.isSupported('file' + e), true);
  });
});

test('binary-only formats are excluded', function () {
  ['.png', '.jpg', '.mp3', '.mp4', '.zip', '.doc', '.xls', '.ppt'].forEach(function (e) {
    assert.equal(parser.isSupported('file' + e), false);
  });
});

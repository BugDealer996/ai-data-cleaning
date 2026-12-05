(function () {
  'use strict';

  var storage = window.AITidyStorage;
  var cleaner = window.AITidyCleaner;
  var tokenizer = window.AITidyTokenizer;
  var fileParser = window.AITidyFileParser;
  var lastCleaned = '';

  var I18N = {
    zh: {
      savedTokens: '已节省 token', chooseFile: '选择文件，自动清洗',
      copyResult: '复制结果', clear: '清空记录',
      parsing: '解析中…', fileDone: '−', fileFail: '无法解析',
      confirmClear: '清空所有记录？'
    },
    en: {
      savedTokens: 'tokens saved', chooseFile: 'Choose a file to clean',
      copyResult: 'Copy result', clear: 'Clear history',
      parsing: 'Parsing…', fileDone: '−', fileFail: 'Unreadable file',
      confirmClear: 'Clear all records?'
    }
  };

  var lang = navigator.language && navigator.language.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
  var t = I18N[lang];

  function applyI18n() {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (t[key]) el.textContent = t[key];
    });
  }

  function load() {
    storage.getHistory().then(function (all) {
      var records = all.filter(function (r) { return r.source !== 'demo'; });
      document.getElementById('savedTokens').textContent = storage.totals(records).savedTokens.toLocaleString();

      var box = document.getElementById('siteList');
      var section = document.getElementById('siteSection');
      box.innerHTML = '';
      if (!records.length) {
        section.hidden = true;
        document.getElementById('clearBtn').hidden = true;
        return;
      }

      var used = {};
      records.forEach(function (r) {
        var id = r.siteId || 'unknown';
        if (!used[id]) used[id] = { name: r.siteName || id, saved: 0 };
        used[id].saved += r.savedTokens || 0;
      });
      Object.keys(used).forEach(function (id) {
        var row = document.createElement('div');
        row.className = 'group';
        var head = document.createElement('div');
        head.className = 'group-head';
        var name = document.createElement('strong');
        name.textContent = used[id].name;
        var saved = document.createElement('span');
        saved.textContent = '−' + used[id].saved.toLocaleString();
        head.appendChild(name);
        head.appendChild(saved);
        row.appendChild(head);
        box.appendChild(row);
      });
      section.hidden = false;
      document.getElementById('clearBtn').hidden = false;
    });
  }

  document.getElementById('masterToggle').addEventListener('change', function (e) {
    storage.setSettings({ enabled: e.target.checked });
  });

  document.getElementById('clearBtn').addEventListener('click', function () {
    if (window.confirm(t.confirmClear)) storage.clearHistory().then(load);
  });

  var popupFile = document.getElementById('popupFile');
  var popupResult = document.getElementById('popupResult');
  var copyFileBtn = document.getElementById('copyFileBtn');
  popupResult.hidden = true;
  copyFileBtn.hidden = true;

  popupFile.addEventListener('change', function () {
    var file = popupFile.files && popupFile.files[0];
    if (!file || !fileParser) return;
    popupResult.hidden = false;
    popupResult.textContent = t.parsing;
    fileParser.parseFile(file, {
      workerSrc: chrome.runtime.getURL('vendor/pdf.worker.min.js')
    }).then(function (parsed) {
      var cleaned = cleaner.cleanText(parsed.text || '');
      if (!cleaned.trim()) {
        popupResult.textContent = t.fileFail;
        return;
      }
      lastCleaned = cleaned;
      var stats = tokenizer.estimateSaving(parsed.text || '', cleaned);
      popupResult.textContent = t.fileDone + ' ' + stats.savedTokens + ' tokens · ' + cleaned.slice(0, 100);
      copyFileBtn.hidden = false;
      storage.addRecord({
        source: 'extension', siteId: 'popup', siteName: lang === 'zh' ? '弹窗' : 'Popup',
        conversationId: 'popup', beforeTokens: stats.beforeTokens, afterTokens: stats.afterTokens,
        savedTokens: stats.savedTokens, savedPercent: stats.savedPercent, fileName: file.name
      }).then(load);
    }).catch(function () { popupResult.textContent = t.fileFail; });
  });

  copyFileBtn.addEventListener('click', function () {
    if (lastCleaned && navigator.clipboard) navigator.clipboard.writeText(lastCleaned);
  });

  applyI18n();
  load();
})();

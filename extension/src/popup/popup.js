(function () {
  'use strict';

  var storage = window.AITidyStorage;
  var cleaner = window.AITidyCleaner;
  var tokenizer = window.AITidyTokenizer;
  var fileParser = window.AITidyFileParser;
  var lastCleaned = '';

  var I18N = {
    zh: {
      title: 'AI Tidy 数据清洗', subtitle: '装上就自动工作，你不用做任何设置',
      metricLabel: '次清洗已帮你省下 token', status: '正常粘贴或上传就行，我会自动清洗 · 点击可选文件',
      copyResult: '复制结果', clear: '清空记录', website: '查看介绍网页',
      parsing: '解析中…', fileFail: '无法解析，请换一个文件'
    },
    en: {
      title: 'AI Tidy', subtitle: 'Works automatically once installed. No setup needed.',
      metricLabel: 'cleanups have saved you tokens', status: 'Just paste or upload — I clean it for you · click to choose a file',
      copyResult: 'Copy result', clear: 'Clear history', website: 'View website',
      parsing: 'Parsing…', fileFail: 'Could not read this file'
    }
  };

  var lang = navigator.language && navigator.language.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
  var t = I18N[lang];

  document.querySelectorAll('[data-i18n]').forEach(function (el) {
    var key = el.getAttribute('data-i18n');
    if (t[key]) el.textContent = t[key];
  });

  function load() {
    storage.getHistory().then(function (all) {
      var records = all.filter(function (r) { return r.source !== 'demo'; });
      document.getElementById('savedTokens').textContent = storage.totals(records).savedTokens.toLocaleString();

      var box = document.getElementById('siteList');
      var section = document.getElementById('siteSection');
      box.innerHTML = '';
      if (!records.length) {
        section.hidden = true;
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
    });
  }

  document.getElementById('clearBtn').addEventListener('click', function () {
    if (window.confirm(lang === 'zh' ? '清空所有记录？' : 'Clear all records?')) storage.clearHistory().then(load);
  });

  var popupFile = document.getElementById('popupFile');
  var popupResult = document.getElementById('popupResult');
  var copyFileBtn = document.getElementById('copyFileBtn');

  document.getElementById('statusRow').addEventListener('click', function () { popupFile.click(); });

  popupFile.addEventListener('change', function () {
    var file = popupFile.files && popupFile.files[0];
    if (!file || !fileParser) return;
    popupResult.hidden = false;
    popupResult.textContent = t.parsing;
    fileParser.parseFile(file, { workerSrc: chrome.runtime.getURL('vendor/pdf.worker.min.js') })
      .then(function (parsed) {
        var cleaned = cleaner.cleanText(parsed.text || '');
        if (!cleaned.trim()) { popupResult.textContent = t.fileFail; return; }
        lastCleaned = cleaned;
        var stats = tokenizer.estimateSaving(parsed.text || '', cleaned);
        popupResult.textContent = '−' + stats.savedTokens + ' tokens · ' + cleaned.slice(0, 100);
        copyFileBtn.hidden = false;
        storage.addRecord({
          source: 'extension', siteId: 'popup', siteName: lang === 'zh' ? '弹窗' : 'Popup',
          conversationId: 'popup', beforeTokens: stats.beforeTokens, afterTokens: stats.afterTokens,
          savedTokens: stats.savedTokens, savedPercent: stats.savedPercent, fileName: file.name
        }).then(load);
      })
      .catch(function () { popupResult.textContent = t.fileFail; });
  });

  copyFileBtn.addEventListener('click', function () {
    if (lastCleaned && navigator.clipboard) navigator.clipboard.writeText(lastCleaned);
  });

  load();
})();

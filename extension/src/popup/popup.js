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
      parsing: '解析中…', fileFail: '无法解析，请换一个文件', noSaving: '没有可节省 token 的改动',
      historyTitle: '最近清洗', historyHint: '时间 · 位置 · 类型',
      srcPaste: '粘贴', srcUpload: '上传', srcInput: '发送前', srcPopup: '弹窗', srcExtension: '插件', srcDemo: '演示',
      zero: '零宽字符', variation: '变体符号', space: '特殊空格', sep: '换行符',
      trail: '行尾空格', blank: '连续空行', html: 'HTML 标签', chars: '字符',
      white: '连续空格', md: 'Markdown 标记', boiler: '页眉页脚/页码', url: '追踪参数', blankpage: '空白页'
    },
    en: {
      title: 'AI Tidy', subtitle: 'Works automatically once installed. No setup needed.',
      metricLabel: 'cleanups have saved you tokens', status: 'Just paste or upload — I clean it for you · click to choose a file',
      copyResult: 'Copy result', clear: 'Clear history', website: 'View website',
      parsing: 'Parsing…', fileFail: 'Could not read this file', noSaving: 'No token-saving changes found',
      historyTitle: 'Recent cleanups', historyHint: 'time · spot · type',
      srcPaste: 'paste', srcUpload: 'upload', srcInput: 'before send', srcPopup: 'popup', srcExtension: 'extension', srcDemo: 'demo',
      zero: 'zero-width', variation: 'variation', space: 'exotic space', sep: 'line break',
      trail: 'trailing space', blank: 'blank lines', html: 'HTML tag', chars: 'chars',
      white: 'extra spaces', md: 'Markdown marks', boiler: 'running head/number', url: 'tracking params', blankpage: 'blank page'
    }
  };

  var lang = navigator.language && navigator.language.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
  var t = I18N[lang];

  document.querySelectorAll('[data-i18n]').forEach(function (el) {
    var key = el.getAttribute('data-i18n');
    if (t[key]) el.textContent = t[key];
  });

  var SOURCE_KEYS = {
    paste: 'srcPaste', upload: 'srcUpload', input: 'srcInput',
    popup: 'srcPopup', extension: 'srcExtension', demo: 'srcDemo'
  };
  var SPOT_KEYS = {
    zero: 'zero', variation: 'variation', space: 'space',
    sep: 'sep', trail: 'trail', blank: 'blank', html: 'html',
    white: 'white', md: 'md', boiler: 'boiler', url: 'url'
  };
  var DETAIL_KEYS = [
    ['zeroWidth', 'zero'], ['variationSelectors', 'variation'], ['exoticSpaces', 'space'],
    ['lineSeparators', 'sep'], ['trailingSpaces', 'trail'], ['blankLines', 'blank'], ['htmlTags', 'html'],
    ['whitespace', 'white'], ['markdown', 'md'], ['boilerplate', 'boiler'],
    ['urlParams', 'url'], ['blankPages', 'blankpage']
  ];

  function pad(value) { return value < 10 ? '0' + value : String(value); }

  function formatTime(timestamp) {
    var date = new Date(timestamp || Date.now());
    var now = new Date();
    var hm = pad(date.getHours()) + ':' + pad(date.getMinutes());
    var sameDay = date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
    return sameDay ? hm : (date.getMonth() + 1) + '/' + date.getDate() + ' ' + hm;
  }

  function sourceLabel(record) {
    return t[SOURCE_KEYS[record.source] || 'srcExtension'];
  }

  function spotLabel(record) {
    var spot = (record.spots || [])[0];
    if (!spot) return '';
    var key = SPOT_KEYS[spot[0]] || 'chars';
    return t[key] + ' @' + spot[1] + (spot[2] > spot[1] + 1 ? '–' + spot[2] : '');
  }

  function detailLabel(record) {
    var details = record.details || {};
    var parts = [];
    DETAIL_KEYS.forEach(function (pair) {
      if (details[pair[0]]) parts.push(t[pair[1]] + ' ' + details[pair[0]]);
    });
    if (!parts.length) {
      var removed = record.removedChars || Math.max(0, (record.beforeChars || 0) - (record.afterChars || 0));
      if (removed) parts.push(t.chars + ' ' + removed);
    }
    return parts.join(' · ');
  }

  function renderHistory(records) {
    var box = document.getElementById('historyList');
    var section = document.getElementById('historySection');
    box.innerHTML = '';
    if (!records.length) {
      section.hidden = true;
      return;
    }
    records.slice().sort(function (a, b) {
      return (b.timestamp || 0) - (a.timestamp || 0);
    }).slice(0, 12).forEach(function (record) {
      var item = document.createElement('div');
      item.className = 'history-item';
      var row = document.createElement('div');
      row.className = 'history-row';
      var name = document.createElement('strong');
      var site = record.siteName || record.siteId || 'AI';
      var conv = record.conversationId && record.conversationId !== 'default' && record.conversationId !== 'popup'
        ? ' / ' + String(record.conversationId).slice(0, 8) : '';
      name.textContent = site + conv;
      var saved = document.createElement('span');
      var savedValue = Number(record.savedTokens) || 0;
      saved.textContent = savedValue > 0 ? '−' + savedValue.toLocaleString() : '0';
      row.appendChild(name);
      row.appendChild(saved);

      var meta = document.createElement('div');
      meta.className = 'history-meta';
      meta.textContent = [
        formatTime(record.timestamp), sourceLabel(record), spotLabel(record), detailLabel(record), record.fileName
      ].filter(Boolean).join(' · ');

      item.appendChild(row);
      item.appendChild(meta);
      box.appendChild(item);
    });
    section.hidden = false;
  }

  function load() {
    storage.getHistory().then(function (all) {
      var records = all.filter(function (r) { return r.source !== 'demo'; });
      // The big number is the number of cleanups (the label says "次清洗"),
      // not the saved-token total. This matches what users expect to see.
      document.getElementById('savedTokens').textContent = String(records.length);

      var box = document.getElementById('siteList');
      var section = document.getElementById('siteSection');
      box.innerHTML = '';
      if (!records.length) {
        section.hidden = true;
        document.getElementById('historySection').hidden = true;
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
      renderHistory(records);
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
        if (!(stats.savedTokens > 0)) { popupResult.textContent = t.noSaving; return; }
        var chars = cleaner.diffStats ? cleaner.diffStats(parsed.text || '', cleaned) : { removedChars: 0 };
        var inspect = cleaner.inspectChanges ? cleaner.inspectChanges(parsed.text || '') : { counts: {}, spots: [] };
        popupResult.textContent = '−' + stats.savedTokens + ' tokens · ' + cleaned.slice(0, 100);
        copyFileBtn.hidden = false;
        storage.addRecord({
          source: 'popup', siteId: 'popup', siteName: lang === 'zh' ? '弹窗' : 'Popup',
          conversationId: 'popup', beforeTokens: stats.beforeTokens, afterTokens: stats.afterTokens,
          savedTokens: stats.savedTokens, savedPercent: stats.savedPercent,
          removedChars: chars.removedChars, details: inspect.counts, spots: inspect.spots,
          fileName: file.name
        }).then(load);
      })
      .catch(function () { popupResult.textContent = t.fileFail; });
  });

  copyFileBtn.addEventListener('click', function () {
    if (lastCleaned && navigator.clipboard) navigator.clipboard.writeText(lastCleaned);
  });

  load();
})();

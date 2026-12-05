(function () {
  'use strict';

  var storage = window.AITidyStorage;
  var sites = window.AITidySites;
  var cleaner = window.AITidyCleaner;
  var tokenizer = window.AITidyTokenizer;
  var fileParser = window.AITidyFileParser;
  var lastCleaned = '';

  var I18N = {
    zh: {
      title: 'AI Tidy', subtitle: '本地粘贴清洗 · 零上传',
      savedTokens: '节省 token', avgSaved: '平均节省', records: '清洗次数',
      sites: '生效网站', clear: '清空记录', history: '历史记录', fileClean: '清洗上传文件（任意文本 / PDF / Office）',
      quickClean: '直接清洗文件', chooseFile: '选择文件，自动清洗',
      fileHint: '在 AI 网站上传文件也会自动清洗', copyResult: '复制清洗结果',
      parsing: '正在本地解析…', fileDone: '已清洗 · 节省约', fileFail: '解析失败，请换一个文件',
      footer: '仅在当前 AI 页面生效 · 数据只保存在本机',
      empty: '还没有清洗记录，去 AI 页面粘贴一段带格式的文字试试。',
      all: '全部', times: '次清洗', tokens: 'tokens'
    },
    en: {
      title: 'AI Tidy', subtitle: 'Local paste cleanup · zero uploads',
      savedTokens: 'Tokens saved', avgSaved: 'Avg. saved', records: 'Cleanups',
      sites: 'Active sites', clear: 'Clear history', history: 'History', fileClean: 'Clean uploaded files (any text / PDF / Office)',
      quickClean: 'Clean a file directly', chooseFile: 'Choose a file to clean',
      fileHint: 'Uploads on AI sites are cleaned automatically too',
      copyResult: 'Copy cleaned result', parsing: 'Parsing locally…',
      fileDone: 'Cleaned · saved ~', fileFail: 'Could not parse this file',
      footer: 'Active on the current AI page only · stored locally',
      empty: 'No records yet. Paste formatted text into an AI chat to begin.',
      all: 'All', times: 'cleanups', tokens: 'tokens'
    }
  };

  var lang = navigator.language && navigator.language.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
  var t = I18N[lang];
  var activeFilter = 'all';

  function applyI18n() {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (t[key]) el.textContent = t[key];
    });
  }

  function formatDate(ts) {
    var d = new Date(ts);
    return lang === 'zh'
      ? (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
      : d.toLocaleString();
  }

  function renderSites(settings) {
    var box = document.getElementById('siteList');
    box.innerHTML = '';
    sites.list.forEach(function (site) {
      var row = document.createElement('div');
      row.className = 'site-row';
      var label = document.createElement('label');
      var input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = settings.siteEnabled[site.id] !== false;
      input.addEventListener('change', function () {
        var next = Object.assign({}, settings.siteEnabled);
        next[site.id] = input.checked;
        storage.setSettings({ siteEnabled: next }).then(load);
      });
      var span = document.createElement('span');
      span.textContent = site.name;
      label.appendChild(input);
      label.appendChild(span);
      row.appendChild(label);
      box.appendChild(row);
    });
  }

  function renderFilters(records) {
    var box = document.getElementById('siteFilters');
    box.innerHTML = '';
    var used = {};
    records.forEach(function (r) { used[r.siteId || 'unknown'] = r.siteName || r.siteId || 'Unknown'; });
    var entries = [['all', t.all]].concat(Object.keys(used).map(function (id) { return [id, used[id]]; }));

    if (activeFilter !== 'all' && !used[activeFilter]) activeFilter = 'all';

    entries.forEach(function (entry) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter' + (activeFilter === entry[0] ? ' active' : '');
      btn.textContent = entry[1];
      btn.addEventListener('click', function () {
        activeFilter = entry[0];
        load();
      });
      box.appendChild(btn);
    });
  }

  function renderHistory(records) {
    var box = document.getElementById('historyList');
    box.innerHTML = '';
    if (!records.length) {
      var empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = t.empty;
      box.appendChild(empty);
      return;
    }

    var totals = storage.totals(records);
    document.getElementById('savedTokens').textContent = totals.savedTokens.toLocaleString();
    document.getElementById('avgSaved').textContent =
      (totals.beforeTokens ? Math.round((totals.savedTokens / totals.beforeTokens) * 100) : 0) + '%';
    document.getElementById('records').textContent = totals.count.toLocaleString();

    storage.groupedHistory(records).forEach(function (group) {
      var el = document.createElement('div');
      el.className = 'group';
      var head = document.createElement('div');
      head.className = 'group-head';
      var name = document.createElement('strong');
      name.textContent = group.siteName;
      var pct = document.createElement('span');
      pct.textContent = '-' + group.savedPercent + '%';
      head.appendChild(name);
      head.appendChild(pct);

      var meta = document.createElement('div');
      meta.className = 'group-meta';
      meta.textContent = formatDate(group.updatedAt) + ' · ' +
        group.records.length + ' ' + t.times + ' · -' +
        group.savedTokens.toLocaleString() + ' ' + t.tokens;

      el.appendChild(head);
      el.appendChild(meta);
      box.appendChild(el);
    });
  }

  function load() {
    Promise.all([storage.getSettings(), storage.getHistory()]).then(function (result) {
      var settings = result[0];
      var records = result[1].filter(function (r) { return r.source !== 'demo'; });
      var visible = activeFilter === 'all'
        ? records
        : records.filter(function (r) { return (r.siteId || 'unknown') === activeFilter; });
      var master = document.getElementById('masterToggle');
      master.checked = settings.enabled;
      document.getElementById('fileToggle').checked = settings.fileUploadClean !== false;
      renderSites(settings);
      renderFilters(records);
      renderHistory(visible);
    });
  }

  document.getElementById('masterToggle').addEventListener('change', function (e) {
    storage.setSettings({ enabled: e.target.checked }).then(load);
  });

  var popupFile = document.getElementById('popupFile');
  var popupResult = document.getElementById('popupResult');
  var copyFileBtn = document.getElementById('copyFileBtn');
  copyFileBtn.disabled = true;

  popupFile.addEventListener('change', function () {
    var file = popupFile.files && popupFile.files[0];
    if (!file || !fileParser) return;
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
      popupResult.textContent = t.fileDone + ' ' + stats.savedTokens + ' tokens\n' + cleaned.slice(0, 120);
      copyFileBtn.disabled = false;
      storage.addRecord({
        source: 'extension', siteId: 'popup', siteName: lang === 'zh' ? '弹窗上传' : 'Popup upload',
        conversationId: 'popup', beforeTokens: stats.beforeTokens, afterTokens: stats.afterTokens,
        savedTokens: stats.savedTokens, savedPercent: stats.savedPercent, fileName: file.name
      }).then(load);
    }).catch(function () { popupResult.textContent = t.fileFail; });
  });

  copyFileBtn.addEventListener('click', function () {
    if (!lastCleaned) return;
    navigator.clipboard.writeText(lastCleaned);
  });

  document.getElementById('fileToggle').addEventListener('change', function (e) {
    storage.setSettings({ fileUploadClean: e.target.checked }).then(load);
  });

  document.getElementById('clearBtn').addEventListener('click', function () {
    if (window.confirm(lang === 'zh' ? '确定清空所有扩展记录吗？' : 'Clear all extension records?')) {
      activeFilter = 'all';
      storage.clearHistory().then(load);
    }
  });

  applyI18n();
  load();
})();

(function () {
  'use strict';

  var cleaner = window.AITidyCleaner;
  var tokenizer = window.AITidyTokenizer;
  var storage = window.AITidyStorage;

  var I18N = {
    zh: {
      navHow: '原理', navDemo: '在线试一试', navHistory: '节省记录', navInstall: '安装',
      ticker: '无网络 · 不上传 · 纯本地 · 零宽字符清除 · token 节省 ·',
      eyebrow: '100% 本地运行 · 不联网 · 不上传',
      heroTitle: '别再为隐形垃圾<br /><em>浪费 token。</em>',
      heroLead: '从网页、PDF、聊天记录复制来的文字，常带着隐藏标签、重复空行和零宽字符。AI Tidy 在你粘贴的一瞬间把它们剥掉，只留下真正要发送给模型的内容。',
      tryNow: '在线试一试', installExt: '安装浏览器插件',
      heroNote: '支持 DeepSeek、ChatGPT、Claude、Kimi、通义等 · 每家 AI 可单独开关',
      factNetwork: '网络请求', factUpload: '上传内容', factLocal: '本地运行',
      cardPath: 'clipboard / raw input', localOnly: 'LOCAL', savingLabel: 'tokens',
      rawDemo: '&lt;div class="post-content"&gt;\n你好&#8203;，这是从网页复制的内容&nbsp;\n&lt;/div&gt;\n&nbsp;\n&nbsp;\n请帮我总结一下。',
      cleanDemo: '你好，这是从网页复制的内容\n请帮我总结一下。',
      rawText: '原始粘贴', localClean: '本地清洗', cleanText: '干净输入',
      howKicker: 'HOW IT WORKS', howTitle: '三步，悄悄省下额度',
      howSub: '从你按下粘贴，到文字进入输入框——整个过程都在本机完成，页面和模型都不知道中间发生了什么。',
      step1Title: '拦截粘贴', step1Body: '在支持的 AI 页面，插件在粘贴事件的最早阶段介入，只读取你粘贴进输入框的内容。',
      step2Title: '本地脱水', step2Body: '优先取纯文本；必要时从 HTML 提取文字。移除零宽字符、合并空行、去掉行尾空格。',
      step3Title: '记录节省', step3Body: '每次清洗都按站点和对话归档，告诉你省了多少 token、占原文的百分之多少。',
      demoKicker: 'LIVE DEMO', demoTitle: '把内容丢进来，看看能省多少',
      demoSub: '所有处理都在你的浏览器里完成，文字不会离开这台电脑。',
      benchTitle: 'LOCAL CLEANING LAB', benchStatus: 'OFFLINE / READY',
      inputLabel: '原始内容', loadSample: '载入示例',
      inputPlaceholder: '粘贴或拖入 txt / md / html 文件…', dropHint: '拖放文件到此处，或点击选择',
      cleanNow: '开始清洗', reset: '清空', outputLabel: '清洗结果', copy: '复制结果',
      outputPlaceholder: '等待输入…',
      beforeTokens: '原文 token', afterTokens: '清洗后', savedTokens: '节省', savedPercent: '节省比例',
      tokenDisclaimer: 'token 为本地估算值，用于观察相对变化，不代表各模型的官方计费结果。',
      emptyInput: '请先粘贴或上传一段内容。', copied: '已复制', copyFail: '复制失败，请手动选择文本',
      historyKicker: 'LOCAL HISTORY', historyTitle: '每一次节省，都留得下来',
      historySub: '下方是这台浏览器里的演示记录；插件内的历史会按「网站 + 对话」单独归档。',
      historyEmpty: '还没有演示记录。试一次清洗，这里就会出现你的第一条数据。',
      cleanups: '次清洗', tokens: 'tokens',
      installKicker: 'INSTALL', installTitle: '三步装好，之后自动工作',
      install1: '下载本仓库的 extension 文件夹',
      install2: '打开 Chrome → 扩展程序 → 开启「开发者模式」→「加载已解压的扩展程序」',
      install3: '在支持的 AI 页面粘贴文字，插件会自动清洗并记录节省',
      privacy: '无网络请求 · 无 API 调用 · 不申请剪贴板读取权限 · 数据只存在本机',
      footerMade: '为节省每一次额度而做'
    },
    en: {
      navHow: 'How', navDemo: 'Try it', navHistory: 'Savings', navInstall: 'Install',
      ticker: 'NO NETWORK · NO UPLOAD · LOCAL ONLY · ZERO WIDTH GONE · TOKENS SAVED ·',
      eyebrow: '100% LOCAL · NO NETWORK · NO UPLOADS',
      heroTitle: 'Stop burning tokens<br /><em>on invisible junk.</em>',
      heroLead: 'Text copied from web pages, PDFs or chats often carries hidden tags, repeated blank lines and zero-width characters. AI Tidy strips them the moment you paste, leaving only what your model actually needs.',
      tryNow: 'Try it online', installExt: 'Install extension',
      heroNote: 'Works with DeepSeek, ChatGPT, Claude, Kimi, Tongyi and more · toggle each AI separately',
      factNetwork: 'network calls', factUpload: 'uploads', factLocal: 'runs locally',
      cardPath: 'clipboard / raw input', localOnly: 'LOCAL', savingLabel: 'tokens',
      rawDemo: '&lt;div class="post-content"&gt;\nHi&#8203;, this text was copied from a web page&nbsp;\n&lt;/div&gt;\n&nbsp;\n&nbsp;\nPlease summarize it for me.',
      cleanDemo: 'Hi, this text was copied from a web page\nPlease summarize it for me.',
      rawText: 'Raw paste', localClean: 'local cleanup', cleanText: 'Clean input',
      howKicker: 'HOW IT WORKS', howTitle: 'Three quiet steps to save quota',
      howSub: 'From the moment you paste to the moment text lands in the input — it all happens on this machine.',
      step1Title: 'Intercept paste', step1Body: 'On supported AI pages, the extension steps in at the earliest paste phase and only touches what you paste into the input box.',
      step2Title: 'Dehydrate locally', step2Body: 'Plain text first; HTML only as a fallback, converted to text. Zero-width characters removed, blank lines merged, trailing spaces trimmed.',
      step3Title: 'Track savings', step3Body: 'Every cleanup is grouped by site and conversation, showing how many tokens you saved and what share of the original it was.',
      demoKicker: 'LIVE DEMO', demoTitle: 'Drop your text in and see the savings',
      demoSub: 'Everything happens inside your browser. Your text never leaves this machine.',
      benchTitle: 'LOCAL CLEANING LAB', benchStatus: 'OFFLINE / READY',
      inputLabel: 'Original text', loadSample: 'Load sample',
      inputPlaceholder: 'Paste text or drop a txt / md / html file here…', dropHint: 'Drop a file here, or click to choose',
      cleanNow: 'Clean it', reset: 'Reset', outputLabel: 'Cleaned result', copy: 'Copy result',
      outputPlaceholder: 'Waiting for input…',
      beforeTokens: 'Original tokens', afterTokens: 'After cleaning', savedTokens: 'Saved', savedPercent: 'Saved %',
      tokenDisclaimer: 'Token counts are local estimates for relative comparison, not official billing results from any model provider.',
      emptyInput: 'Please paste or upload some text first.', copied: 'Copied', copyFail: 'Copy failed, please select the text manually',
      historyKicker: 'LOCAL HISTORY', historyTitle: 'Every saving stays on record',
      historySub: 'Below are demo records in this browser; extension history is grouped by site + conversation.',
      historyEmpty: 'No demo records yet. Run a cleanup and your first entry will appear here.',
      cleanups: 'cleanups', tokens: 'tokens',
      installKicker: 'INSTALL', installTitle: 'Three steps, then it just works',
      install1: 'Download the extension folder from this repository',
      install2: 'Open Chrome → Extensions → Developer mode → Load unpacked',
      install3: 'Paste into a supported AI page; cleanup and tracking happen automatically',
      privacy: 'No network requests · no API calls · no clipboard permission · data stays on this device',
      footerMade: 'Made to save every bit of quota'
    }
  };

  var SAMPLE = [
    '<div class="article-body">',
    '你好\u200b，这是一段从网页复制过来的文字\u00a0。',
    '</div>',
    '',
    '',
    '  ',
    '请帮我总结一下这段话的要点。\u200b',
    '',
    '',
    '&nbsp;',
    '谢谢！'
  ].join('\n');

  var langKey = 'aitidy.site.lang';
  var systemLang = navigator.language && navigator.language.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
  var savedLang = null;
  try { savedLang = localStorage.getItem(langKey); } catch (e) { /* ignore */ }
  var urlLang = new URLSearchParams(window.location.search).get('lang');
  var lang = urlLang === 'zh' || urlLang === 'en'
    ? urlLang
    : (savedLang === 'zh' || savedLang === 'en' ? savedLang : systemLang);
  var t = I18N[lang];

  function applyI18n() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (t[key]) el.textContent = t[key];
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-html');
      if (t[key]) el.innerHTML = t[key];
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-placeholder');
      if (t[key]) el.placeholder = t[key];
    });
    document.getElementById('langBtn').textContent = lang === 'zh' ? 'EN' : '中';
  }

  document.getElementById('langBtn').addEventListener('click', function () {
    lang = lang === 'zh' ? 'en' : 'zh';
    t = I18N[lang];
    try { localStorage.setItem(langKey, lang); } catch (e) { /* ignore */ }
    applyI18n();
    renderHistory();
  });

  var rawInput = document.getElementById('rawInput');
  var cleanOutput = document.getElementById('cleanOutput');
  var scanWrap = document.querySelector('.scan-wrap');

  function animate(el, target, suffix) {
    var start = 0;
    var duration = 420;
    var startTime = performance.now();
    function frame(now) {
      var p = Math.min(1, (now - startTime) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(start + (target - start) * eased).toLocaleString() + (suffix || '');
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function renderHistory() {
    var box = document.getElementById('demoHistory');
    box.innerHTML = '';
    var records = [];
    storage.getHistory().then(function (all) {
      records = all.filter(function (r) { return r.source === 'demo'; }).slice(0, 6);
      if (!records.length) {
        var empty = document.createElement('div');
        empty.className = 'history-empty';
        empty.textContent = t.historyEmpty;
        box.appendChild(empty);
        return;
      }
      records.forEach(function (r) {
        var card = document.createElement('div');
        card.className = 'history-card';
        var top = document.createElement('div');
        top.className = 'top';
        var site = document.createElement('span');
        site.className = 'site';
        site.textContent = new Date(r.timestamp).toLocaleString();
        var pct = document.createElement('span');
        pct.className = 'pct';
        pct.textContent = '-' + (r.savedPercent || 0) + '%';
        top.appendChild(site); top.appendChild(pct);

        var meta = document.createElement('div');
        meta.className = 'meta';
        meta.textContent = '-' + (r.savedTokens || 0).toLocaleString() + ' ' + t.tokens + ' · ' +
          (r.beforeChars || 0).toLocaleString() + ' → ' + (r.afterChars || 0).toLocaleString() + ' chars';

        var bar = document.createElement('div');
        bar.className = 'bar';
        var fill = document.createElement('span');
        fill.style.width = Math.max(2, Math.min(100, r.savedPercent || 0)) + '%';
        bar.appendChild(fill);

        card.appendChild(top); card.appendChild(meta); card.appendChild(bar);
        box.appendChild(card);
      });
    });
  }

  function runClean() {
    var raw = rawInput.value;
    if (!raw.trim()) {
      cleanOutput.textContent = t.emptyInput;
      return;
    }
    scanWrap.classList.remove('scanning');
    void scanWrap.offsetWidth;
    scanWrap.classList.add('scanning');

    setTimeout(function () {
      var cleaned = cleaner.cleanText(raw);
      var tokenStats = tokenizer.estimateSaving(raw, cleaned);
      var charStats = cleaner.diffStats(raw, cleaned);
      cleanOutput.textContent = cleaned || '∅';

      animate(document.getElementById('beforeTokens'), tokenStats.beforeTokens);
      animate(document.getElementById('afterTokens'), tokenStats.afterTokens);
      animate(document.getElementById('savedTokens'), tokenStats.savedTokens);
      animate(document.getElementById('savedPercent'), tokenStats.savedPercent, '%');

      storage.addRecord({
        source: 'demo',
        siteId: 'demo',
        siteName: lang === 'zh' ? '网页演示' : 'Web demo',
        conversationId: 'demo',
        beforeTokens: tokenStats.beforeTokens,
        afterTokens: tokenStats.afterTokens,
        savedTokens: tokenStats.savedTokens,
        savedPercent: tokenStats.savedPercent,
        beforeChars: charStats.beforeChars,
        afterChars: charStats.afterChars,
        removedChars: charStats.removedChars
      }).then(renderHistory);
    }, 520);
  }

  document.getElementById('cleanBtn').addEventListener('click', runClean);

  document.getElementById('sampleBtn').addEventListener('click', function () {
    rawInput.value = SAMPLE;
    rawInput.focus();
  });

  document.getElementById('resetBtn').addEventListener('click', function () {
    rawInput.value = '';
    cleanOutput.textContent = t.outputPlaceholder;
    ['beforeTokens', 'afterTokens', 'savedTokens'].forEach(function (id) {
      document.getElementById(id).textContent = '0';
    });
    document.getElementById('savedPercent').textContent = '0%';
  });

  document.getElementById('copyBtn').addEventListener('click', function () {
    var btn = this;
    var text = cleanOutput.textContent;
    if (!text || text === t.outputPlaceholder || text === t.emptyInput) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        btn.textContent = t.copied;
        setTimeout(function () { btn.textContent = t.copy; }, 1200);
      }).catch(function () { btn.textContent = t.copyFail; });
    } else {
      btn.textContent = t.copyFail;
    }
  });

  function readFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      rawInput.value = String(reader.result || '');
    };
    reader.readAsText(file);
  }

  document.getElementById('fileInput').addEventListener('change', function (e) {
    readFile(e.target.files[0]);
  });

  var dropZone = document.getElementById('dropZone');
  ['dragenter', 'dragover'].forEach(function (name) {
    dropZone.addEventListener(name, function (e) {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
  });
  ['dragleave', 'drop'].forEach(function (name) {
    dropZone.addEventListener(name, function (e) {
      e.preventDefault();
      dropZone.classList.remove('dragover');
    });
  });
  dropZone.addEventListener('drop', function (e) {
    readFile(e.dataTransfer.files[0]);
  });

  applyI18n();
  renderHistory();
})();

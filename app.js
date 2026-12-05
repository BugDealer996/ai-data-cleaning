(function () {
  'use strict';

  var cleaner = window.AITidyCleaner;
  var tokenizer = window.AITidyTokenizer;
  var storage = window.AITidyStorage;

  var I18N = {
    zh: {
      navFeat: '功能', navDemo: '体验', navInstall: '安装', navFaq: '问答', navGh: 'GitHub',
      pill: '100% 本地运行 · 零 API 调用',
      heroTitle: '别再为隐形垃圾<br /><span class="grad">浪费 token。</span>',
      heroDesc: '从网页、PDF 或聊天记录复制来的文字，常带着隐藏标签、重复空行和零宽字符。AI Tidy 在你粘贴的一瞬间把它们剥掉，只留下真正要发送给模型的内容。',
      heroDownload: '下载插件 ZIP', heroGh: '查看源码',
      heroNote: '无需账号 · 无需密钥 · 数据永不离开浏览器',
      cardTitle: '清洗工作台', cardModel: 'LOCAL FILTER', cardFoot: '本地清洗完成 · 零上传',
      noiseTag: '检测到 6 处隐形字符', filtering: '本地过滤',
      typing: '正在输入', cleaned: '已清洗',
      rawText: '原始输入', cleanText: '纯净输出',
      rawDemo: '&lt;div&gt;你好&#8203;，&nbsp;这是隐形垃圾&lt;/div&gt;\n&nbsp;\n&nbsp;\n请帮我总结一下。',
      cleanDemo: '你好，这是隐形垃圾\n请帮我总结一下。',
      st1: '网络请求', st2: '上传内容', st3: '本地运行',
      fk: 'WHY IT WORKS', ft: '四层设计，省得明明白白', fd: '不请求任何服务，所有清洗都在浏览器本地完成。轻量、安静、可随时关闭。',
      f1t: '纯文本优先', f1d: '优先读取 text/plain，不从富文本里塞进多余的格式代码。',
      f2t: 'HTML 安全降级', f2d: '只有拿不到纯文本时才解析 HTML，并且只把提取出的文字写回输入框。',
      f3t: '多家 AI 适配', f3d: '内置 DeepSeek、ChatGPT、Claude、Gemini 等站点，每家都能单独开关。',
      f4t: '轻量本地记录', f4d: '只存站点、对话 ID 和几个数字，不保存原文，最多保留 200 条。',
      dk: 'TRY IT LIVE', dt: '亲手玩一玩', dd: '下面的演示直接运行网页里的真实算法，数据不会离开你的浏览器。',
      d1d: '粘贴带格式的文字，或拖入任意文本文件；PDF 与 Office 文件会自动提取文字。',
      d2d: '隐藏字符、多余空行和 HTML 残留都会被剥掉。',
      inputLabel: '原始内容', outputLabel: '清洗结果',
      inputPlaceholder: '粘贴或拖入任意文本文件；PDF / Office 也可…', dropHint: '拖放文件到此处，或点击选择',
      cleanNow: '开始清洗', loadSample: '载入示例', reset: '清空', copy: '复制结果',
      outputPlaceholder: '等待输入…',
      beforeTokens: '原文 token', afterTokens: '清洗后', savedTokens: '节省', savedPercent: '节省比例',
      tokenDisclaimer: 'token 为本地估算值，用于观察相对变化，不代表各模型的官方计费结果。',
      ik: 'GET STARTED', it: '三步装好，之后自动工作', id: '无需编译，无需命令行，直接在 Chrome 中加载即可。',
      s1t: '下载插件', s1d: '点页面上的下载按钮拿到 ZIP，解压后得到含 manifest.json 的 extension 文件夹。',
      s2t: '加载到 Chrome', s2d: '打开扩展页面，开启开发者模式，点击「加载已解压的扩展程序」并选择文件夹。',
      s3t: '粘贴或上传', s3d: '支持 DeepSeek、ChatGPT、Claude、Gemini 等；粘贴文本和上传文件都会自动清洗。',
      fqk: 'GOOD TO KNOW', fqt: '常见问题',
      q1: '会上传我粘贴的内容吗？', a1: '不会。清洗、token 估算和历史记录全部在本机完成，插件不发起任何网络请求，也不申请剪贴板读取权限。',
      q2: '支持哪些 AI 网站？', a2: '内置 DeepSeek、ChatGPT、Claude、Kimi、通义、文心一言、豆包和 Gemini。每家都能在插件弹窗里单独开关，新增站点只需改一处配置。',
      q3: '历史记录会保存原文吗？', a3: '不会。每条记录只有站点 ID、对话 ID、时间戳和几个数字，最多保留 200 条；你也可以在弹窗里一键清空。',
      q4: '支持哪些文件？', a4: '任意文本文件（txt、md、json、csv、日志、代码等），以及 PDF、docx、xlsx、pptx。全部在浏览器本地解析；扫描版图片 PDF 没有文字层，需要先做 OCR。',
      ct: '开源、免费、即刻可用', cd: '下载 ZIP 解压后，在 Chrome 扩展页加载即可。',
      cb: '下载插件 ZIP', dn: '纯本地运行 · 无 API 调用 · MIT 开源',
      emptyInput: '请先粘贴或上传一段内容。', copied: '已复制', copyFail: '复制失败，请手动选择文本'
    },
    en: {
      navFeat: 'Features', navDemo: 'Try it', navInstall: 'Install', navFaq: 'FAQ', navGh: 'GitHub',
      pill: '100% LOCAL · ZERO API CALLS',
      heroTitle: 'Stop burning tokens<br /><span class="grad">on invisible junk.</span>',
      heroDesc: 'Text copied from web pages, PDFs or chats often carries hidden tags, repeated blank lines and zero-width characters. AI Tidy strips them the moment you paste, leaving only what your model actually needs.',
      heroDownload: 'Download extension ZIP', heroGh: 'View source',
      heroNote: 'No account · no API key · your data never leaves the browser',
      cardTitle: 'Cleaning workbench', cardModel: 'LOCAL FILTER', cardFoot: 'Cleaned locally · zero uploads',
      noiseTag: '6 invisible characters found', filtering: 'Filtering locally',
      typing: 'typing…', cleaned: 'cleaned',
      rawText: 'Raw input', cleanText: 'Clean output',
      rawDemo: '&lt;div&gt;Hi&#8203;,&nbsp;this is invisible junk&lt;/div&gt;\n&nbsp;\n&nbsp;\nPlease summarize it for me.',
      cleanDemo: 'Hi, this is invisible junk\nPlease summarize it for me.',
      st1: 'network requests', st2: 'uploads', st3: 'runs locally',
      fk: 'WHY IT WORKS', ft: 'Four layers, clear savings', fd: 'No external services. Every cleanup happens in your browser. Lightweight, quiet, and easy to turn off.',
      f1t: 'Plain text first', f1d: 'Reads text/plain first, so rich-text formatting never sneaks into your tokens.',
      f2t: 'Safe HTML fallback', f2d: 'HTML is parsed only when plain text is unavailable, and only extracted text is inserted.',
      f3t: 'Works across AI sites', f3d: 'Built in for DeepSeek, ChatGPT, Claude, Gemini and more — each can be toggled separately.',
      f4t: 'Lightweight records', f4d: 'Only site IDs, conversation IDs and a few numbers are stored. No original text, 200 records max.',
      dk: 'TRY IT LIVE', dt: 'Have a play', dd: 'The demo below runs the real local algorithm. Your text never leaves the browser.',
      d1d: 'Paste formatted text, or drop any text file. PDF and Office files are parsed locally.',
      d2d: 'Hidden characters, extra blank lines and HTML residue are stripped away.',
      inputLabel: 'Original text', outputLabel: 'Cleaned result',
      inputPlaceholder: 'Paste text or drop any text file; PDF / Office work too…', dropHint: 'Drop a file here, or click to choose',
      cleanNow: 'Clean it', loadSample: 'Load sample', reset: 'Reset', copy: 'Copy result',
      outputPlaceholder: 'Waiting for input…',
      beforeTokens: 'Original tokens', afterTokens: 'After cleaning', savedTokens: 'Saved', savedPercent: 'Saved %',
      tokenDisclaimer: 'Token counts are local estimates for relative comparison, not official billing results.',
      ik: 'GET STARTED', it: 'Three steps, then it just works', id: 'No build tools, no commands. Load it straight into Chrome.',
      s1t: 'Download the extension', s1d: 'Use the download button on this page, unzip it, and find the extension folder with manifest.json.',
      s2t: 'Load into Chrome', s2d: 'Open the extensions page, enable Developer mode, then Load unpacked and choose the folder.',
      s3t: 'Paste or upload', s3d: 'Works with DeepSeek, ChatGPT, Claude, Gemini and more. Pasted text and uploaded files are cleaned automatically.',
      fqk: 'GOOD TO KNOW', fqt: 'FAQ',
      q1: 'Will my pasted text be uploaded?', a1: 'No. Cleaning, token estimates and history all stay on this machine. The extension makes no network requests and asks for no clipboard permission.',
      q2: 'Which AI sites are supported?', a2: 'DeepSeek, ChatGPT, Claude, Kimi, Tongyi, Yiyan, Doubao and Gemini are built in. Each can be toggled in the popup, and adding a site is one config change.',
      q3: 'Does history store the original text?', a3: 'No. Each record contains only a site ID, conversation ID, timestamp and a few numbers, capped at 200. You can clear everything from the popup.',
      q4: 'Which file types are supported?', a4: 'Any text file (txt, md, json, csv, logs, code, etc.), plus PDF, docx, xlsx and pptx. Everything is parsed locally in your browser. Scanned image PDFs have no text layer and need OCR first.',
      ct: 'Open source, free, ready to use', cd: 'Download the ZIP, unzip it, and load the extension in Chrome.',
      cb: 'Download extension ZIP', dn: 'Local only · no API calls · MIT licensed',
      emptyInput: 'Please paste or upload some text first.', copied: 'Copied', copyFail: 'Copy failed, please select the text manually'
    }
  };

  // Language is detected from the system only. The hidden ?lang override is for previews/tests.
  var params = new URLSearchParams(window.location.search);
  var forced = params.get('lang');
  var systemLang = navigator.language && navigator.language.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
  var lang = forced === 'zh' || forced === 'en' ? forced : systemLang;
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
  }

  var rawInput = document.getElementById('rawInput');
  var cleanOutput = document.getElementById('cleanOutput');
  var scanWrap = document.querySelector('.scan-wrap');

  /* Playful hero demo: the cleaning workbench types like a real input. */
  function startHeroTyping() {
    var rawEl = document.getElementById('heroRaw');
    var cleanEl = document.getElementById('heroClean');
    var rawBubble = document.getElementById('rawBubble');
    var cleanBubble = document.getElementById('cleanBubble');
    var band = document.querySelector('.filter-band');
    var noise = document.querySelector('.noise-tag');
    if (!rawEl || !cleanEl || !band || !rawBubble || !cleanBubble) return;

    var rawText = rawEl.textContent;
    var cleanText = cleanEl.textContent;
    var caret = document.createElement('span');
    caret.className = 'caret';
    caret.setAttribute('aria-hidden', 'true');

    function type(el, text, bubble, done) {
      var i = 0;
      bubble.classList.add('typing');
      el.textContent = '';
      el.appendChild(caret);
      var timer = setInterval(function () {
        i += 1;
        el.textContent = text.slice(0, i);
        el.appendChild(caret);
        if (i >= text.length) {
          clearInterval(timer);
          bubble.classList.remove('typing');
          setTimeout(done, 620);
        }
      }, 32);
    }

    function cycle() {
      band.classList.remove('active');
      rawBubble.classList.remove('typing');
      cleanBubble.classList.remove('typing');
      if (noise) noise.classList.remove('hidden');
      cleanEl.textContent = '';
      type(rawEl, rawText, rawBubble, function () {
        band.classList.add('active');
        if (noise) noise.classList.add('hidden');
        setTimeout(function () {
          band.classList.remove('active');
          type(cleanEl, cleanText, cleanBubble, function () {
            setTimeout(cycle, 1800);
          });
        }, 1100);
      });
    }
    setTimeout(cycle, 500);
  }

  function animate(el, target, suffix) {
    var startTime = performance.now();
    function frame(now) {
      var p = Math.min(1, (now - startTime) / 420);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased).toLocaleString() + (suffix || '');
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function runClean() {
    var raw = rawInput.value;
    if (!raw.trim()) { cleanOutput.textContent = t.emptyInput; return; }

    scanWrap.classList.remove('scanning');
    void scanWrap.offsetWidth;
    scanWrap.classList.add('scanning');

    setTimeout(function () {
      var cleaned = cleaner.cleanText(raw);
      var tokens = tokenizer.estimateSaving(raw, cleaned);
      var chars = cleaner.diffStats(raw, cleaned);
      cleanOutput.textContent = cleaned || '∅';

      animate(document.getElementById('beforeTokens'), tokens.beforeTokens);
      animate(document.getElementById('afterTokens'), tokens.afterTokens);
      animate(document.getElementById('savedTokens'), tokens.savedTokens);
      animate(document.getElementById('savedPercent'), tokens.savedPercent, '%');

      storage.addRecord({
        source: 'demo', siteId: 'demo', siteName: lang === 'zh' ? '网页演示' : 'Web demo',
        conversationId: 'demo',
        beforeTokens: tokens.beforeTokens, afterTokens: tokens.afterTokens,
        savedTokens: tokens.savedTokens, savedPercent: tokens.savedPercent,
        beforeChars: chars.beforeChars, afterChars: chars.afterChars,
        removedChars: chars.removedChars
      });
    }, 520);
  }

  document.getElementById('cleanBtn').addEventListener('click', runClean);

  document.getElementById('sampleBtn').addEventListener('click', function () {
    rawInput.value = [
      '<div class="article-body">', '你好\u200b，这是一段从网页复制过来的文字\u00a0。', '</div>',
      '', '', '  ', '请帮我总结一下这段话的要点。\u200b', '', '', '&nbsp;', '谢谢！'
    ].join('\n');
    rawInput.focus();
  });

  document.getElementById('resetBtn').addEventListener('click', function () {
    rawInput.value = '';
    cleanOutput.textContent = t.outputPlaceholder;
    ['beforeTokens', 'afterTokens', 'savedTokens'].forEach(function (id) { document.getElementById(id).textContent = '0'; });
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

  var parser = window.AITidyFileParser;
  var fileBusy = false;

  function readFile(file) {
    if (!file || !parser) return;
    if (!parser.isSupported(file.name)) {
      cleanOutput.textContent = lang === 'zh' ? '暂不支持该文件格式' : 'Unsupported file type';
      return;
    }
    if (fileBusy) return;
    fileBusy = true;
    cleanOutput.textContent = lang === 'zh' ? '正在本地解析文件…' : 'Parsing file locally…';

    var workerSrc = 'extension/vendor/pdf.worker.min.js';
    parser.parseFile(file, { workerSrc: workerSrc }).then(function (parsed) {
      rawInput.value = parsed.text || '';
      fileBusy = false;
      if (!rawInput.value.trim()) {
        cleanOutput.textContent = lang === 'zh' ? '没有从文件中提取到文字（扫描版 PDF 需先 OCR）' : 'No text extracted (scanned PDFs need OCR)';
      } else {
        runClean(); // Upload triggers cleaning immediately — no extra click needed.
      }
    }).catch(function () {
      fileBusy = false;
      cleanOutput.textContent = lang === 'zh' ? '文件解析失败，请换一个文件试试' : 'Could not parse this file';
    });
  }
  var dropZone = document.getElementById('dropZone');
  document.getElementById('fileInput').addEventListener('change', function (e) { readFile(e.target.files[0]); });
  ['dragenter', 'dragover'].forEach(function (name) {
    dropZone.addEventListener(name, function (e) { e.preventDefault(); dropZone.classList.add('dragover'); });
  });
  ['dragleave', 'drop'].forEach(function (name) {
    dropZone.addEventListener(name, function (e) { e.preventDefault(); dropZone.classList.remove('dragover'); });
  });
  dropZone.addEventListener('drop', function (e) { readFile(e.dataTransfer.files[0]); });

  var progress = document.getElementById('progress');
  function updateProgress() {
    var h = document.documentElement;
    var max = h.scrollHeight - h.clientHeight;
    progress.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + '%';
  }
  window.addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();

  var glow = document.getElementById('cursor-glow');
  window.addEventListener('pointermove', function (e) {
    document.documentElement.style.setProperty('--mx', e.clientX + 'px');
    document.documentElement.style.setProperty('--my', e.clientY + 'px');
  }, { passive: true });
  if (glow) glow.style.pointerEvents = 'none';

  applyI18n();
  startHeroTyping();
})();

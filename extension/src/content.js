/*
 * Content script: intercept paste on supported AI pages, clean locally, insert text.
 * Runs in the capture phase so it sees the event before the page's own handlers.
 */
(function () {
  'use strict';

  var cleaner = window.AITidyCleaner;
  var tokenizer = window.AITidyTokenizer;
  var storage = window.AITidyStorage;
  var sites = window.AITidySites;
  var fileParser = window.AITidyFileParser;

  var site = sites && sites.match(window.location.href);
  if (!site || !cleaner || !tokenizer || !storage) return;

  var settings = storage.DEFAULT_SETTINGS;

  storage.getSettings().then(function (value) { settings = value; });
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area !== 'local' || !changes['aitidy.settings.v1']) return;
      storage.getSettings().then(function (value) { settings = value; });
    });
  }

  function isEditable(node) {
    if (!node || node.nodeType !== 1) return false;
    var tag = node.tagName;
    return tag === 'TEXTAREA' || tag === 'INPUT' || node.isContentEditable === true;
  }

  function insertText(element, text) {
    element.focus();

    // Preferred: keeps caret position and undo stack on contenteditable.
    try {
      if (typeof document.execCommand === 'function' && document.execCommand('insertText', false, text)) {
        return;
      }
    } catch (e) { /* fall through */ }

    if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
      var start = element.selectionStart == null ? element.value.length : element.selectionStart;
      var end = element.selectionEnd == null ? start : element.selectionEnd;
      if (typeof element.setRangeText === 'function') {
        element.setRangeText(text, start, end, 'end');
      } else {
        element.value = element.value.slice(0, start) + text + element.value.slice(end);
      }
      element.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }

    var selection = window.getSelection();
    if (!selection || !selection.rangeCount) return;
    var range = selection.getRangeAt(0);
    range.deleteContents();
    var node = document.createTextNode(text);
    range.insertNode(node);
    range.setStartAfter(node);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function toastText(saved) {
    var zh = navigator.language && navigator.language.toLowerCase().indexOf('zh') === 0;
    return zh
      ? '已清洗 · 节省约 ' + saved + ' tokens'
      : 'Cleaned · saved ~' + saved + ' tokens';
  }

  // Follow the system theme via CSSOM. Writing inline styles is allowed even
  // on sites with a strict Content-Security-Policy.
  function toastColors() {
    var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    return dark
      ? { bg: 'rgba(28,34,54,.72)', border: 'rgba(255,255,255,.16)', color: '#f2f4fb', shadow: '0 10px 30px rgba(0,0,0,.36)' }
      : { bg: 'rgba(255,255,255,.72)', border: 'rgba(255,255,255,.9)', color: '#1c2230', shadow: '0 10px 30px rgba(40,60,120,.18)' };
  }

  function showToast(saved) {
    if (!settings.showToast) return;
    var old = document.getElementById('aitidy-toast');
    if (old) old.remove();

    var box = document.createElement('div');
    var c = toastColors();
    box.id = 'aitidy-toast';
    box.textContent = toastText(saved);
    box.setAttribute('role', 'status');
    box.style.cssText = [
      'position:fixed', 'right:18px', 'bottom:18px', 'z-index:2147483647',
      'padding:10px 14px', 'border-radius:12px',
      'font:12px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
      'background:' + c.bg, 'border:1px solid ' + c.border, 'color:' + c.color,
      'box-shadow:' + c.shadow,
      '-webkit-backdrop-filter:blur(18px) saturate(160%)', 'backdrop-filter:blur(18px) saturate(160%)',
      'pointer-events:none', 'opacity:0', 'transition:opacity .25s ease'
    ].join(';');

    (document.body || document.documentElement).appendChild(box);
    requestAnimationFrame(function () {
      box.style.opacity = '1';
      setTimeout(function () {
        box.style.opacity = '0';
        setTimeout(function () { if (box.parentNode) box.remove(); }, 300);
      }, 1600);
    });
  }

  function onPaste(event) {
    if (event.__aitidySeen) return;
    event.__aitidySeen = true;
    if (!storage.isSiteEnabled(settings, site.id)) return;
    if (!isEditable(event.target)) return;

    var payload = cleaner.fromClipboard(event.clipboardData);
    if (!payload) return;

    var cleaned = cleaner.cleanText(payload.text, { html: payload.source === 'html' });
    if (!cleaned || cleaned === payload.text) return;

    // Conservative fallback: let the browser paste normally if we cannot insert.
    event.preventDefault();
    insertText(event.target, cleaned);

    // Keep the persisted record intentionally small: IDs, timestamp and numbers only.
    // No original text, no cleaned text, no HTML is ever written to storage.
    var tokenStats = tokenizer.estimateSaving(payload.text, cleaned);
    recordCleanup('paste', payload.text, cleaned, tokenStats);

    showToast(tokenStats.savedTokens);
  }

  // Register on window capture as well as document capture. Some sites attach
  // their own capture listener on document and stop propagation before ours.
  function addCapture(type, handler) {
    window.addEventListener(type, handler, true);
    document.addEventListener(type, handler, true);
  }
  addCapture('paste', onPaste);

  /* ---------- File upload cleaning ---------- */

  var processingUploads = false;

  function fileWorkerSrc() {
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.getURL) return '';
    return chrome.runtime.getURL('vendor/pdf.worker.min.js');
  }

  function baseName(name) {
    return String(name || 'file').replace(/\.[^.]+$/, '');
  }

  function recordCleanup(source, raw, cleaned, stats, extra) {
    var chars = cleaner.diffStats ? cleaner.diffStats(raw, cleaned) : { removedChars: 0 };
    var inspect = cleaner.inspectChanges ? cleaner.inspectChanges(raw) : { counts: {}, spots: [] };
    var record = {
      source: source,
      siteId: site.id,
      siteName: site.name,
      conversationId: sites.conversationId(window.location.href),
      beforeTokens: stats.beforeTokens,
      afterTokens: stats.afterTokens,
      savedTokens: stats.savedTokens,
      savedPercent: stats.savedPercent,
      beforeChars: chars.beforeChars,
      afterChars: chars.afterChars,
      removedChars: chars.removedChars,
      details: inspect.counts,
      spots: inspect.spots
    };
    if (extra) {
      Object.keys(extra).forEach(function (key) { record[key] = extra[key]; });
    }
    storage.addRecord(record);
  }

  function processFiles(files) {
    if (!fileParser || processingUploads) return Promise.resolve(null);
    var list = Array.prototype.slice.call(files || []);
    var supported = list.filter(function (f) { return fileParser.isSupported(f.name); });
    if (!supported.length) return Promise.resolve(null);

    processingUploads = true;
    var output = list.map(function (f) { return f; });
    var totalSaved = 0;

    var chain = Promise.resolve();
    supported.forEach(function (file, index) {
      chain = chain.then(function () {
        return fileParser.parseFile(file, {
          workerSrc: fileWorkerSrc(),
          pdfjsLib: window.pdfjsLib
        }).then(function (parsed) {
          var raw = parsed.text || '';
          if (!raw.trim()) return;
          var cleaned = cleaner.cleanText(raw);
          if (!cleaned.trim()) return;
          var stats = tokenizer.estimateSaving(raw, cleaned);
          totalSaved += stats.savedTokens;
          output[index] = new File([cleaned], baseName(file.name) + '.txt', { type: 'text/plain' });
          recordCleanup('upload', raw, cleaned, stats, {
            fileName: file.name,
            fileType: (file.name.match(/\.([^.]+)$/) || [])[1] || 'txt'
          });
        }).catch(function () {
          // Keep the original file when parsing fails; never block the user's upload.
        });
      });
    });

    return chain.then(function () {
      processingUploads = false;
      if (!totalSaved) return null;
      showToast(totalSaved);
      return output;
    });
  }

  function canCleanFiles() {
    return !!(fileParser && storage.isSiteEnabled(settings, site.id) && settings.fileUploadClean !== false);
  }

  function onFileChange(event) {
    if (event.__aitidySeen) return;
    event.__aitidySeen = true;
    if (event.__aitidyHandled || !canCleanFiles()) return;
    var input = event.target;
    if (!input || input.tagName !== 'INPUT' || input.type !== 'file') return;
    if (!input.files || !input.files.length) return;

    var original = Array.prototype.slice.call(input.files);
    if (!original.some(function (f) { return fileParser.isSupported(f.name); })) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    processFiles(original).then(function (replacement) {
      var use = replacement || original;
      var dt = new DataTransfer();
      use.forEach(function (f) { dt.items.add(f); });
      try { input.files = dt.files; } catch (e) { /* keep original if assignment is blocked */ }
      var next = new Event('change', { bubbles: true, cancelable: true });
      next.__aitidyHandled = true;
      next.__aitidySeen = true;
      input.dispatchEvent(next);
    });
  }

  function onFileDrop(event) {
    if (event.__aitidySeen) return;
    event.__aitidySeen = true;
    if (event.__aitidyHandled || !canCleanFiles()) return;
    var dt = event.dataTransfer;
    if (!dt || !dt.files || !dt.files.length) return;
    var original = Array.prototype.slice.call(dt.files);
    if (!original.some(function (f) { return fileParser.isSupported(f.name); })) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    processFiles(original).then(function (replacement) {
      var use = replacement || original;
      var nextDt = new DataTransfer();
      use.forEach(function (f) { nextDt.items.add(f); });
      var target = event.target && event.target.nodeType === 1 ? event.target : document.body;
      var next = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: nextDt });
      next.__aitidyHandled = true;
      next.__aitidySeen = true;
      target.dispatchEvent(next);
    });
  }

  /* ---------- Clean whatever is in the input box before sending ---------- */

  var EDITABLE_SELECTOR = 'textarea,input:not([type=file]):not([type=hidden]),[contenteditable="true"],[contenteditable="plaintext-only"]';

  function editableText(el) {
    if (!el || el.nodeType !== 1) return '';
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') return el.value || '';
    if (el.isContentEditable) return el.innerText || el.textContent || '';
    return '';
  }

  function replaceEditableText(el, text) {
    if (!el || el.nodeType !== 1) return false;
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      if (el.value === text) return false;
      el.value = text;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }
    if (!el.isContentEditable) return false;
    el.focus();
    var range = document.createRange();
    range.selectNodeContents(el);
    var selection = window.getSelection();
    if (selection) {
      selection.removeAllRanges();
      selection.addRange(range);
    }
    var inserted = false;
    try {
      inserted = typeof document.execCommand === 'function' && document.execCommand('insertText', false, text);
    } catch (e) { inserted = false; }
    if (!inserted) {
      range.deleteContents();
      range.insertNode(document.createTextNode(text));
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  function cleanEditables(scope) {
    if (!storage.isSiteEnabled(settings, site.id)) return 0;
    var root = scope && scope.querySelectorAll ? scope : document;
    var nodes = Array.prototype.slice.call(root.querySelectorAll(EDITABLE_SELECTOR));
    var saved = 0;
    nodes.forEach(function (el) {
      var raw = editableText(el);
      if (!raw || !raw.trim()) return;
      var cleaned = cleaner.cleanText(raw);
      if (!cleaned || cleaned === raw) return;
      var stats = tokenizer.estimateSaving(raw, cleaned);
      if (!replaceEditableText(el, cleaned)) return;
      saved += stats.savedTokens;
      recordCleanup('input', raw, cleaned, stats);
    });
    return saved;
  }

  function isSendControl(node) {
    if (!node || node.nodeType !== 1) return false;
    var el = node.closest ? node.closest('button,[role="button"],input[type="submit"]') : null;
    if (!el) return false;
    if (el.tagName === 'INPUT' && el.type === 'submit') return true;
    var label = [
      el.getAttribute('aria-label'), el.getAttribute('title'), el.getAttribute('data-testid'),
      el.getAttribute('id'), typeof el.className === 'string' ? el.className : '', el.textContent || ''
    ].join(' ').toLowerCase();
    return /send|submit|发送|提交/.test(label);
  }

  function onBeforeSend(event) {
    if (event.__aitidySeen) return;
    event.__aitidySeen = true;
    if (event.isComposing) return;

    var saved = 0;
    if (event.type === 'submit') {
      saved = cleanEditables(event.target);
    } else if (event.type === 'keydown') {
      if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
      var active = document.activeElement;
      if (!isEditable(event.target) && !isEditable(active)) return;
      saved = cleanEditables(isEditable(active) ? active.parentNode : null);
    } else if (event.type === 'click') {
      if (!isSendControl(event.target)) return;
      saved = cleanEditables(null);
    }
    if (saved > 0) showToast(saved);
  }

  addCapture('change', onFileChange);
  addCapture('drop', onFileDrop);
  addCapture('keydown', onBeforeSend);
  addCapture('click', onBeforeSend);
  addCapture('submit', onBeforeSend);
})();

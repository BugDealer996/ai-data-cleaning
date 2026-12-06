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
    if (tag === 'INPUT') return node.type !== 'file' && node.type !== 'hidden';
    return tag === 'TEXTAREA' || node.isContentEditable === true;
  }

  /** Shadow DOM retargets event.target to the host; the real node is in composedPath. */
  function eventPath(event) {
    return event && typeof event.composedPath === 'function' ? event.composedPath() : [];
  }

  function editableFromEvent(event) {
    var path = eventPath(event);
    for (var i = 0; i < path.length; i += 1) {
      if (isEditable(path[i])) return path[i];
    }
    return isEditable(event && event.target) ? event.target : null;
  }

  function fileInputFromEvent(event) {
    var path = eventPath(event);
    for (var i = 0; i < path.length; i += 1) {
      var node = path[i];
      if (node && node.nodeType === 1 && node.tagName === 'INPUT' && node.type === 'file') return node;
    }
    var t = event && event.target;
    return t && t.nodeType === 1 && t.tagName === 'INPUT' && t.type === 'file' ? t : null;
  }

  function deepActiveElement(root) {
    var el = root && (root.activeElement || (root === document && document.activeElement));
    var guard = 0;
    while (el && el.shadowRoot && el.shadowRoot.activeElement && guard++ < 10) {
      el = el.shadowRoot.activeElement;
    }
    return el;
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

  // Refined glass toast, following the system natively via light-dark().
  // Inline styles survive strict site CSP.
  function showToast(saved) {
    if (!settings.showToast) return;
    var old = document.getElementById('aitidy-toast');
    if (old) old.remove();

    var box = document.createElement('div');
    box.id = 'aitidy-toast';
    box.textContent = toastText(saved);
    box.setAttribute('role', 'status');
    box.style.cssText = [
      'position:fixed', 'right:18px', 'bottom:18px', 'z-index:2147483647',
      'padding:11px 15px', 'border-radius:14px', 'color-scheme:light dark',
      'font:12px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
      'background:light-dark(rgba(255,255,255,.62), rgba(40,46,66,.48))',
      'border:1px solid light-dark(rgba(255,255,255,.92), rgba(255,255,255,.16))',
      'color:light-dark(#0f1115, #f3f5fb)',
      'box-shadow:inset 0 1px 0 light-dark(rgba(255,255,255,.95), rgba(255,255,255,.14)), 0 12px 32px light-dark(rgba(45,65,130,.18), rgba(0,0,0,.4))',
      '-webkit-backdrop-filter:blur(22px) saturate(180%)', 'backdrop-filter:blur(22px) saturate(180%)',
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
    var target = editableFromEvent(event);
    if (!target) return;

    var payload = cleaner.fromClipboard(event.clipboardData);
    if (!payload) return;

    var cleaned = cleaner.cleanText(payload.text, { html: payload.source === 'html' });
    if (!cleaned || cleaned === payload.text) return;

    // Conservative fallback: let the browser paste normally if we cannot insert.
    event.preventDefault();
    insertText(target, cleaned);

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
  // React/Shadow DOM can re-dispatch the same picker action several times.
  // Without this, one upload produces two identical history records.
  var lastFileBatch = { sig: '', at: 0 };

  function batchSignature(list) {
    return (list || []).map(function (f) {
      return (f && f.name || '') + '|' + (f && f.size || 0) + '|' + (f && f.lastModified || 0);
    }).join(';');
  }

  function isFreshBatch(list) {
    var sig = batchSignature(list);
    var now = Date.now();
    if (sig === lastFileBatch.sig && now - lastFileBatch.at < 2000) return false;
    lastFileBatch.sig = sig;
    lastFileBatch.at = now;
    return true;
  }

  function fileWorkerSrc() {
    // After the extension is reloaded, an old content script on an unrefreshed
    // tab keeps running but chrome.runtime is dead. getURL then throws
    // "Extension context invalidated." Return empty so parsing degrades
    // gracefully instead of surfacing an uncaught promise error.
    try {
      if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.getURL) return '';
      return chrome.runtime.getURL('vendor/pdf.worker.min.js');
    } catch (e) {
      return '';
    }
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
          // Nothing was actually saved: keep the user's original file and do
          // not write a "−0" record or rename it to .txt for no reason.
          if (!(stats.savedTokens > 0)) return;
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
    var input = fileInputFromEvent(event);
    if (!input || !input.files || !input.files.length) return;

    var original = Array.prototype.slice.call(input.files);
    if (!original.some(function (f) { return fileParser.isSupported(f.name); })) return;
    if (!isFreshBatch(original)) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    processFiles(original).then(function (replacement) {
      var use = replacement || original;
      var dt = new DataTransfer();
      use.forEach(function (f) { dt.items.add(f); });
      try { input.files = dt.files; } catch (e) { /* keep original if assignment is blocked */ }
      var next = new Event('change', { bubbles: true, cancelable: true, composed: true });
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
    if (!isFreshBatch(original)) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    processFiles(original).then(function (replacement) {
      var use = replacement || original;
      var nextDt = new DataTransfer();
      use.forEach(function (f) { nextDt.items.add(f); });
      var target = event.target && event.target.nodeType === 1 ? event.target : document.body;
      var next = new DragEvent('drop', { bubbles: true, cancelable: true, composed: true, dataTransfer: nextDt });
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

  function collectEditables(root, out, seen) {
    if (!root || !root.querySelectorAll || seen.indexOf(root) >= 0) return;
    seen.push(root);
    var found = root.querySelectorAll(EDITABLE_SELECTOR);
    for (var i = 0; i < found.length; i += 1) {
      if (out.indexOf(found[i]) < 0) out.push(found[i]);
    }
    for (var j = 0; j < found.length; j += 1) {
      if (found[j].shadowRoot) collectEditables(found[j].shadowRoot, out, seen);
    }
    var all = root.querySelectorAll('*');
    for (var k = 0; k < all.length; k += 1) {
      if (all[k].shadowRoot) collectEditables(all[k].shadowRoot, out, seen);
    }
  }

  function cleanEditables(scope) {
    if (!storage.isSiteEnabled(settings, site.id)) return 0;
    var nodes = [];
    collectEditables(scope && scope.querySelectorAll ? scope : document, nodes, []);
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

  function sendControlFromEvent(event) {
    var path = eventPath(event);
    for (var i = 0; i < path.length; i += 1) {
      if (isSendControl(path[i])) return path[i];
    }
    return isSendControl(event && event.target) ? event.target : null;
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
      var active = deepActiveElement(document);
      var typed = editableFromEvent(event) || (isEditable(active) ? active : null);
      if (!typed) return;
      saved = cleanEditables(typed.parentNode || typed);
    } else if (event.type === 'click') {
      if (!sendControlFromEvent(event)) return;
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

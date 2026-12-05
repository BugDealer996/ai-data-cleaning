/*
 * Text cleaning core.
 * Shared by the Chrome extension and the landing-page demo.
 * UMD wrapper: works as a browser global (AITidyCleaner) and as a CommonJS module.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AITidyCleaner = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Zero-width / format characters that add tokens but no meaning.
  // U+200D (ZWJ) is intentionally kept so emoji sequences are not broken.
  var ZERO_WIDTH_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u00AD\u034F\u061C\u1680\u180E\u200B\u200C\u200E\u200F\u2060-\u2064\u2066-\u206F\u3164\uFEFF\uFFA0]/g;
  var VARIATION_SELECTOR_RE = /[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/gu;
  var EXOTIC_SPACE_RE = /[\u00A0\u2007\u202F\u3000]/g;
  var LINE_SEPARATOR_RE = /[\u2028\u2029]/g;
  var HTML_ENTITY_BASIC = [
    [/&nbsp;/gi, ' '],
    [/&amp;/gi, '&'],
    [/&lt;/gi, '<'],
    [/&gt;/gi, '>'],
    [/&quot;/gi, '"'],
    [/&#39;|&apos;/gi, "'"]
  ];
  var BLOCK_TAGS = 'p,div,li,tr,section,article,header,footer,aside,blockquote,pre,h1,h2,h3,h4,h5,h6,table,ul,ol,dl,dt,dd,figure';

  /** Decode the small set of entities we care about (Node fallback for DOMParser). */
  function decodeEntities(text) {
    var out = String(text);
    HTML_ENTITY_BASIC.forEach(function (pair) {
      out = out.replace(pair[0], pair[1]);
    });
    out = out.replace(/&#x([0-9a-f]+);/gi, function (_, hex) {
      try { return String.fromCodePoint(parseInt(hex, 16)); } catch (e) { return _; }
    });
    out = out.replace(/&#(\d+);/g, function (_, dec) {
      try { return String.fromCodePoint(parseInt(dec, 10)); } catch (e) { return _; }
    });
    return out;
  }

  /** Extract readable text from pasted HTML without ever returning the HTML itself. */
  function htmlToText(html) {
    var source = String(html || '');
    if (typeof DOMParser !== 'undefined') {
      try {
        var doc = new DOMParser().parseFromString(source, 'text/html');
        Array.prototype.forEach.call(
          doc.querySelectorAll('script,style,noscript,svg,template,iframe,object'),
          function (node) { node.remove(); }
        );
        Array.prototype.forEach.call(doc.querySelectorAll('br'), function (node) {
          node.replaceWith('\n');
        });
        Array.prototype.forEach.call(doc.querySelectorAll(BLOCK_TAGS), function (node) {
          node.appendChild(doc.createTextNode('\n'));
        });
        return decodeEntities(doc.body.textContent || '');
      } catch (e) {
        // Fall through to the regex implementation.
      }
    }

    return decodeEntities(
      source
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<(script|style|noscript|svg|template|iframe|object)[\s\S]*?<\/\1>/gi, '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(?:p|div|li|tr|section|article|h[1-6]|blockquote|pre|table|ul|ol)>/gi, '\n')
        .replace(/<[^>]+>/g, '')
    );
  }

  /** Conservative heuristic: do not strip angle brackets in ordinary code/text. */
  function looksLikeHtml(text) {
    var tags = text.match(/<\/?[a-zA-Z][^>]*>/g) || [];
    if (tags.length < 2) return false;
    if (!/<\/[a-zA-Z][^>]*>/.test(text)) return false;
    return text.length / tags.length < 220;
  }

  /**
   * Remove invisible noise from text.
   * @param {string} raw
   * @param {{html?: boolean, stripHtmlInPlain?: boolean, collapseBlankLines?: boolean}} options
   * @returns {string}
   */
  function cleanText(raw, options) {
    var opts = options || {};
    var text = raw == null ? '' : String(raw);

    text = text.replace(/\r\n?/g, '\n');

    if (opts.html || (opts.stripHtmlInPlain !== false && looksLikeHtml(text))) {
      text = htmlToText(text);
    }

    text = text
      .replace(ZERO_WIDTH_RE, '')
      .replace(VARIATION_SELECTOR_RE, '')
      .replace(EXOTIC_SPACE_RE, ' ')
      .replace(LINE_SEPARATOR_RE, '\n');

    // Trailing spaces on each line are almost never meaningful.
    text = text.replace(/[\t ]+$/gm, '');

    if (opts.collapseBlankLines !== false) {
      text = text.replace(/\n{3,}/g, '\n\n');
    }

    return text.replace(/^\n+/, '').replace(/\n+$/, '');
  }

  /**
   * Prefer text/plain. Only fall back to text/html when plain text is empty,
   * and always convert HTML to text before returning it.
   */
  function fromClipboard(clipboardData) {
    if (!clipboardData || typeof clipboardData.getData !== 'function') return null;

    var plain = clipboardData.getData('text/plain');
    if (plain && plain.trim()) return { text: plain, source: 'plain' };

    var html = clipboardData.getData('text/html');
    if (html && html.trim()) {
      var extracted = htmlToText(html);
      if (extracted.trim()) return { text: extracted, source: 'html' };
    }

    if (plain) return { text: plain, source: 'plain' };
    return null;
  }

  /** Character-level and line-level difference used by the stats UI. */
  function diffStats(before, after) {
    var a = before == null ? '' : String(before);
    var b = after == null ? '' : String(after);
    return {
      beforeChars: a.length,
      afterChars: b.length,
      removedChars: Math.max(0, a.length - b.length),
      removedPercent: a.length ? Math.max(0, Math.round(((a.length - b.length) / a.length) * 100)) : 0
    };
  }

  /**
   * Lightweight change fingerprint for history rows: counts plus at most 8
   * character ranges where noise was found. No source text is stored.
   */
  function inspectChanges(raw, options) {
    var text = raw == null ? '' : String(raw);
    var opts = options || {};
    var counts = {
      zeroWidth: 0, variationSelectors: 0, exoticSpaces: 0,
      lineSeparators: 0, trailingSpaces: 0, blankLines: 0, htmlTags: 0
    };
    var spots = [];

    function scan(kind, pattern) {
      var flags = pattern.flags != null ? pattern.flags : 'g';
      if (flags.indexOf('g') < 0) flags += 'g';
      var re = new RegExp(pattern.source, flags);
      var match;
      var count = 0;
      while ((match = re.exec(text)) !== null) {
        count += 1;
        if (spots.length < 8) spots.push([kind, match.index, match.index + match[0].length]);
        if (match[0].length === 0) re.lastIndex += 1;
      }
      return count;
    }

    counts.zeroWidth = scan('zero', ZERO_WIDTH_RE);
    counts.variationSelectors = scan('variation', VARIATION_SELECTOR_RE);
    counts.exoticSpaces = scan('space', EXOTIC_SPACE_RE);
    counts.lineSeparators = scan('sep', LINE_SEPARATOR_RE);
    counts.trailingSpaces = scan('trail', /[\t ]+$/gm);
    counts.blankLines = scan('blank', /\n{3,}/g);
    if (opts.html || looksLikeHtml(text)) {
      counts.htmlTags = scan('html', /<\/?[a-zA-Z][^>]*>/g);
    }

    spots.sort(function (a, b) { return a[1] - b[1]; });
    return { counts: counts, spots: spots.slice(0, 8) };
  }

  return {
    cleanText: cleanText,
    htmlToText: htmlToText,
    fromClipboard: fromClipboard,
    diffStats: diffStats,
    inspectChanges: inspectChanges,
    looksLikeHtml: looksLikeHtml
  };
});

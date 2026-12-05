/*
 * Local, offline token estimator.
 * It is NOT the official DeepSeek tokenizer. It is a transparent heuristic:
 *   CJK ideographs/kana/hangul ~ 1 token each
 *   emoji                     ~ 1.5 tokens each
 *   digits / Latin / marks    ~ 0.25-0.33 tokens each
 * The UI always labels the number as an estimate.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AITidyTokenizer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CJK_RE = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/u;
  var EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

  /** @returns {number} estimated token count (always >= 0) */
  function estimateTokens(text) {
    if (text == null || text === '') return 0;
    var chars = Array.from(String(text));
    var weight = 0;
    for (var i = 0; i < chars.length; i += 1) {
      var ch = chars[i];
      if (/\s/u.test(ch)) weight += 0.2;
      else if (EMOJI_RE.test(ch)) weight += 1.5;
      else if (CJK_RE.test(ch)) weight += 1;
      else if (/[0-9]/u.test(ch)) weight += 0.33;
      else weight += 0.25;
    }
    return Math.max(0, Math.ceil(weight));
  }

  function estimateSaving(before, after) {
    var b = estimateTokens(before);
    var a = estimateTokens(after);
    return {
      beforeTokens: b,
      afterTokens: a,
      savedTokens: Math.max(0, b - a),
      savedPercent: b ? Math.max(0, Math.round(((b - a) / b) * 100)) : 0
    };
  }

  return { estimateTokens: estimateTokens, estimateSaving: estimateSaving };
});

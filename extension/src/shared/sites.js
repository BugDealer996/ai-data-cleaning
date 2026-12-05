/*
 * Site registry. Adding another AI assistant only requires one entry here.
 * No network calls, no special permissions.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AITidySites = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SITES = [
    { id: 'deepseek', name: 'DeepSeek', hosts: ['chat.deepseek.com', 'deepseek.com'] },
    { id: 'chatgpt', name: 'ChatGPT', hosts: ['chatgpt.com', 'chat.openai.com'] },
    { id: 'claude', name: 'Claude', hosts: ['claude.ai'] },
    { id: 'kimi', name: 'Kimi', hosts: ['kimi.com', 'kimi.moonshot.cn'] },
    { id: 'tongyi', name: '通义千问', hosts: ['tongyi.com'] },
    { id: 'yiyan', name: '文心一言', hosts: ['yiyan.baidu.com'] },
    { id: 'doubao', name: '豆包', hosts: ['doubao.com'] },
    { id: 'gemini', name: 'Gemini', hosts: ['gemini.google.com'] }
  ];

  function hostnameMatches(hostname, site) {
    return site.hosts.some(function (host) {
      return hostname === host || hostname.endsWith('.' + host);
    });
  }

  /** @returns {object|null} site config for the given URL string */
  function match(url) {
    try {
      var parsed = new URL(url);
      for (var i = 0; i < SITES.length; i += 1) {
        if (hostnameMatches(parsed.hostname, SITES[i])) return SITES[i];
      }
    } catch (e) {
      return null;
    }
    return null;
  }

  /** Stable key for one AI conversation, used to group saved records. */
  function conversationId(url) {
    try {
      var parsed = new URL(url);
      var found = parsed.pathname.match(/\/(?:c|s|chat|conversation)\/([A-Za-z0-9_-]{8,})/);
      if (found) return found[1];
      var parts = parsed.pathname.split('/').filter(Boolean);
      var last = parts[parts.length - 1];
      return last && last.length >= 8 ? last : 'default';
    } catch (e) {
      return 'default';
    }
  }

  function matchPatterns() {
    var patterns = [];
    SITES.forEach(function (site) {
      site.hosts.forEach(function (host) {
        patterns.push('https://' + host + '/*');
      });
    });
    return patterns;
  }

  return {
    list: SITES,
    match: match,
    conversationId: conversationId,
    matchPatterns: matchPatterns
  };
});

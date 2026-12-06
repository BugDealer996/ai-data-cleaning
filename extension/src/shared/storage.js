/*
 * Thin storage abstraction.
 * Uses chrome.storage.local in the extension and localStorage in the demo page.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AITidyStorage = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SETTINGS_KEY = 'aitidy.settings.v1';
  var HISTORY_KEY = 'aitidy.history.v1';
  // Records contain only IDs and small numbers – never the cleaned or original text.
  // 200 entries is roughly a few dozen KB, so long-term use stays lightweight.
  var MAX_RECORDS = 200;
  // One picker action can fire input+change+drops and both extensions may
  // observe it. Collapse identical records inside this window so the popup
  // never shows the same cleanup twice.
  var DEDUPE_MS = 2000;
  var recentRecords = [];
  // chrome.storage.local reads and writes are async. Two concurrent
  // addRecord() calls used to read the same array and overwrite each other —
  // that is why records kept disappearing. All mutations now run in one queue.
  var writeQueue = Promise.resolve();

  function enqueue(task) {
    var result = writeQueue.then(task, task);
    writeQueue = result.catch(function () {});
    return result;
  }

  function recordSignature(record) {
    return [
      record.source || '', record.siteId || '', record.conversationId || '',
      record.fileName || '', record.savedTokens || 0, record.removedChars || 0,
      JSON.stringify(record.details || {}),
      JSON.stringify((record.spots || []).slice(0, 4))
    ].join('|');
  }

  var DEFAULT_SETTINGS = {
    enabled: true,
    showToast: true,
    fileUploadClean: true,
    siteEnabled: {}
  };

  function backend() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) return chrome.storage.local;
    if (typeof localStorage !== 'undefined') {
      return {
        get: function (keys, cb) {
          var out = {};
          (Array.isArray(keys) ? keys : [keys]).forEach(function (key) {
            try {
              var raw = localStorage.getItem(key);
              if (raw != null) out[key] = JSON.parse(raw);
            } catch (e) { /* ignore malformed local data */ }
          });
          cb(out);
        },
        set: function (obj, cb) {
          Object.keys(obj).forEach(function (key) {
            localStorage.setItem(key, JSON.stringify(obj[key]));
          });
          if (cb) cb();
        }
      };
    }
    return null;
  }

  function read(key, fallback) {
    return new Promise(function (resolve) {
      var store = backend();
      if (!store) return resolve(fallback);
      store.get(key, function (result) {
        var value = result && result[key];
        resolve(value === undefined ? fallback : value);
      });
    });
  }

  function write(key, value) {
    return new Promise(function (resolve) {
      var store = backend();
      if (!store) return resolve();
      store.set((function () {
        var obj = {}; obj[key] = value; return obj;
      })(), function () { resolve(); });
    });
  }

  function getSettings() {
    return read(SETTINGS_KEY, DEFAULT_SETTINGS).then(function (settings) {
      return Object.assign({}, DEFAULT_SETTINGS, settings || {}, {
        siteEnabled: Object.assign({}, DEFAULT_SETTINGS.siteEnabled, (settings || {}).siteEnabled || {})
      });
    });
  }

  function setSettings(settings) {
    return getSettings().then(function (current) {
      return write(SETTINGS_KEY, Object.assign({}, current, settings || {}));
    });
  }

  function isSiteEnabled(settings, siteId) {
    return !!(settings && settings.enabled && settings.siteEnabled[siteId] !== false);
  }

  function getHistory() {
    return read(HISTORY_KEY, []).then(function (records) {
      return Array.isArray(records) ? records : [];
    });
  }

  function addRecord(record) {
    // Zero-saving text files are still cleanups. Keep the record; the popup
    // formats 0 as "0" instead of "−0" so no negative-zero noise is shown.
    var sig = recordSignature(record);
    return enqueue(function () {
      var now = Date.now();
      recentRecords = recentRecords.filter(function (r) { return now - r.at < DEDUPE_MS; });
      if (recentRecords.some(function (r) { return r.sig === sig; })) return null;
      recentRecords.push({ sig: sig, at: now });
      return getHistory().then(function (history) {
        var next = Object.assign({}, record, {
          id: String(now) + '-' + Math.random().toString(36).slice(2, 7),
          timestamp: record.timestamp || now
        });
        return write(HISTORY_KEY, [next].concat(history).slice(0, MAX_RECORDS)).then(function () {
          return next;
        });
      });
    });
  }

  function clearHistory() {
    return enqueue(function () {
      recentRecords = [];
      return write(HISTORY_KEY, []);
    });
  }

  /** Aggregate records into site -> conversation groups. */
  function groupedHistory(records) {
    var groups = [];
    var index = {};
    (records || []).forEach(function (record) {
      var key = (record.siteId || 'unknown') + '::' + (record.conversationId || 'default');
      if (!index[key]) {
        var group = {
          key: key,
          siteId: record.siteId || 'unknown',
          siteName: record.siteName || 'Unknown',
          conversationId: record.conversationId || 'default',
          records: [],
          beforeTokens: 0,
          afterTokens: 0,
          savedTokens: 0,
          savedPercent: 0,
          updatedAt: record.timestamp || 0
        };
        index[key] = group;
        groups.push(group);
      }
      var g = index[key];
      g.records.push(record);
      g.beforeTokens += record.beforeTokens || 0;
      g.afterTokens += record.afterTokens || 0;
      g.savedTokens += record.savedTokens || 0;
      g.savedPercent = g.beforeTokens ? Math.round((g.savedTokens / g.beforeTokens) * 100) : 0;
      g.updatedAt = Math.max(g.updatedAt, record.timestamp || 0);
    });
    return groups;
  }

  function totals(records) {
    return (records || []).reduce(function (acc, r) {
      acc.beforeTokens += r.beforeTokens || 0;
      acc.afterTokens += r.afterTokens || 0;
      acc.savedTokens += r.savedTokens || 0;
      acc.count += 1;
      return acc;
    }, { beforeTokens: 0, afterTokens: 0, savedTokens: 0, count: 0 });
  }

  return {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    getSettings: getSettings,
    setSettings: setSettings,
    isSiteEnabled: isSiteEnabled,
    getHistory: getHistory,
    addRecord: addRecord,
    clearHistory: clearHistory,
    groupedHistory: groupedHistory,
    totals: totals
  };
});

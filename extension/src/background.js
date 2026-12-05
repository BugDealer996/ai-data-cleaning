/*
 * Background worker: initialize settings on first install.
 * No network requests are made by this extension.
 */
(function () {
  'use strict';

  if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.onInstalled) return;

  chrome.runtime.onInstalled.addListener(function () {
    if (!chrome.storage || !chrome.storage.local) return;
    chrome.storage.local.get('aitidy.settings.v1', function (result) {
      if (result && result['aitidy.settings.v1']) return;
      chrome.storage.local.set({
        'aitidy.settings.v1': { enabled: true, showToast: true, siteEnabled: {} }
      });
    });
  });
})();

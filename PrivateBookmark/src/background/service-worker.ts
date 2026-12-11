/**
 * Deliberately minimal. The service worker never sees keys or decrypted data:
 * all cryptography happens in the popup / dashboard pages, whose memory is
 * discarded when they close.
 */
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    void chrome.tabs.create({ url: chrome.runtime.getURL('app.html') });
  }
});

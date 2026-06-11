(function () {
  if (window.__pdHintHookInstalled) return;
  window.__pdHintHookInstalled = true;

  function sendHint(url, referer, filename) {
    if (!pdShouldReportNetworkUrl(url)) return;
    try {
      chrome.runtime.sendMessage({
        type: 'pd_network_download_hint',
        url: url,
        referer: referer || location.href || '',
        filename: filename || ''
      });
    } catch (_) {}
  }

  const origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = function (input, init) {
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      sendHint(url, location.href, '');
      return origFetch.apply(this, arguments);
    };
  }

  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    if (typeof url === 'string') sendHint(url, location.href, '');
    return origOpen.apply(this, arguments);
  };
})();

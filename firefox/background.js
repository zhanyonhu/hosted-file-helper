let PD_ENABLED = false;
let PD_SEND_USER_AGENT = true;
let PD_SEND_COOKIE = true;
let PD_SEND_REFERER = true;
const DEFAULT_PREFS = {
  enabled: false,
  sendUserAgent: true,
  sendCookie: true,
  sendReferer: true
};

const PD_PROTOCOL_PREFIX = 'InternetFileDownloader://adddownload?d=';
const PD_DEFAULT_BRIDGE_PORT = 26519;
const PD_BRIDGE_HOST_CANDIDATES = ['127.0.0.1', 'localhost'];
let PD_BRIDGE_PORT = PD_DEFAULT_BRIDGE_PORT;

const g_knownDownloadIds = new Set();
let g_downloadGuardReady = false;
let g_browserSuspending = false;
let g_downloadsListenerRegistered = false;
let g_networkCaptureRegistered = false;

const g_cdFilenameByUrl = new Map();
const CD_FILENAME_CACHE_MAX = 256;
const g_downloadHintsByTab = new Map();
const DOWNLOAD_HINT_MAX_AGE_MS = 120000;
const DOWNLOAD_HINT_MAX_PER_TAB = 16;

function parseDownloadStartTimeMs(item) {
  if (!item || !item.startTime) return 0;
  const t = Date.parse(item.startTime);
  return Number.isFinite(t) ? t : 0;
}

function downloadsApi() {
  if (typeof browser !== 'undefined' && browser.downloads) return browser.downloads;
  return chrome.downloads;
}

function basenameFromPath(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/[/\\]+$/, '');
  if (!trimmed) return '';
  const idx = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'));
  const base = idx >= 0 ? trimmed.slice(idx + 1) : trimmed;
  return sanitizeFilename(base);
}

async function resolveSuggestedFilenameForDownload(item) {
  if (!item || !item.url) return '';
  const fromCd = takeCdFilename(item.url);
  if (fromCd) return fromCd;
  let rawName = item.filename || '';
  if (!rawName && item.id != null) {
    try {
      const found = await downloadsApi().search({ id: item.id });
      if (found && found[0] && found[0].filename) rawName = found[0].filename;
    } catch (_) {}
  }
  const fromItem = basenameFromPath(rawName);
  if (fromItem) return fromItem;
  return deriveFilenameFromUrl(item.url, '');
}

async function initDownloadTakeoverGuard() {
  g_knownDownloadIds.clear();
  g_downloadGuardReady = false;
  try {
    const items = await downloadsApi().search({});
    for (const it of items) {
      if (it && it.id != null) g_knownDownloadIds.add(it.id);
    }
  } catch (_) {}
  g_downloadGuardReady = true;
}

function isReplayDownloadItem(item) {
  if (!item || item.id == null) return false;
  return g_knownDownloadIds.has(item.id);
}

function markDownloadItemSeen(item) {
  if (item && item.id != null) g_knownDownloadIds.add(item.id);
}

function shouldTakeoverDownloadItem(item) {
  if (g_browserSuspending) return false;
  if (g_downloadGuardReady && isReplayDownloadItem(item)) return false;
  const startMs = parseDownloadStartTimeMs(item);
  if (startMs > 0) {
    const ageMs = Date.now() - startMs;
    const maxAge = g_downloadGuardReady ? 120000 : 8000;
    if (ageMs > maxAge || ageMs < -2000) return false;
  }
  return true;
}

try {
  chrome.runtime.onSuspend.addListener(() => {
    g_browserSuspending = true;
  });
} catch (_) {}

function parseContentDispositionFilename(headerValue) {
  if (!headerValue || typeof headerValue !== 'string') return '';
  let fn = '';
  const m1 = headerValue.match(/filename\*=UTF-8''([^;]+)/i);
  const m2 = headerValue.match(/filename\s*=\s*"([^"]+)"/i);
  const m3 = headerValue.match(/filename\s*=\s*([^;\s"]+)/i);
  if (m1 && m1[1]) {
    try { fn = decodeURIComponent(m1[1]); } catch (_) { fn = m1[1]; }
  } else if (m2 && m2[1]) fn = m2[1];
  else if (m3 && m3[1]) fn = m3[1];
  return sanitizeFilename(fn);
}

function rememberCdFilename(url, filename) {
  if (!url || !filename) return;
  if (g_cdFilenameByUrl.size >= CD_FILENAME_CACHE_MAX) {
    const firstKey = g_cdFilenameByUrl.keys().next().value;
    if (firstKey) g_cdFilenameByUrl.delete(firstKey);
  }
  g_cdFilenameByUrl.set(url, filename);
}

function takeCdFilename(url) {
  if (!url) return '';
  const fn = g_cdFilenameByUrl.get(url) || '';
  if (fn) g_cdFilenameByUrl.delete(url);
  return fn;
}

function rememberDownloadHint(tabId, url, filename, referer) {
  if (tabId == null || tabId < 0 || !url) return;
  let list = g_downloadHintsByTab.get(tabId);
  if (!list) {
    list = [];
    g_downloadHintsByTab.set(tabId, list);
  }
  list.push({
    url,
    filename: filename || '',
    referer: referer || '',
    ts: Date.now()
  });
  while (list.length > DOWNLOAD_HINT_MAX_PER_TAB) list.shift();
}

function takeRecentDownloadHint(tabId) {
  if (tabId == null || tabId < 0) return null;
  const list = g_downloadHintsByTab.get(tabId);
  if (!list || !list.length) return null;
  const now = Date.now();
  while (list.length && now - list[0].ts > DOWNLOAD_HINT_MAX_AGE_MS) list.shift();
  if (!list.length) {
    g_downloadHintsByTab.delete(tabId);
    return null;
  }
  return list.pop();
}

function ingestDownloadHintFromContent(tabId, url, referer, filename) {
  if (tabId == null || tabId < 0 || !url) return;
  if (!pdUrlLooksLikeHostedFileDownload(url)) return;
  const fn = filename ? sanitizeFilename(filename) : '';
  if (fn) rememberCdFilename(url, fn);
  rememberDownloadHint(tabId, url, fn, referer || '');
}

function headerValueFromResponse(headers, name) {
  const key = (name || '').toLowerCase();
  const h = (headers || []).find((x) => (x.name || '').toLowerCase() === key);
  return h && h.value ? h.value : '';
}

function isLikelyAttachmentResponse(details) {
  const cd = headerValueFromResponse(details.responseHeaders, 'content-disposition');
  if (cd && /attachment|filename\s*=/i.test(cd)) return true;
  const ct = headerValueFromResponse(details.responseHeaders, 'content-type');
  if (!ct) return false;
  const ctl = ct.toLowerCase().split(';')[0].trim();
  if (ctl === 'application/json' || ctl === 'text/html' || ctl === 'text/plain' || ctl.startsWith('text/')) {
    return false;
  }
  if (ctl === 'application/octet-stream') return true;
  if (ctl.startsWith('application/') && !ctl.includes('json') && !ctl.includes('javascript')) return true;
  return false;
}

function handleDownloadHintHeaders(details) {
  if (!PD_ENABLED || !details || !details.url) return;
  if (details.tabId == null || details.tabId < 0) return;
  if (details.statusCode < 200 || details.statusCode >= 400) return;
  const url = details.url;
  if (url.startsWith('blob:') || url.startsWith('data:')) return;
  let hostname = '';
  try {
    hostname = new URL(url).hostname;
  } catch (_) {
    return;
  }
  if (pdHostIsExcluded(hostname)) return;

  const cd = headerValueFromResponse(details.responseHeaders, 'content-disposition');
  const fn = parseContentDispositionFilename(cd);
  const attachmentLike = isLikelyAttachmentResponse(details);
  if (!attachmentLike && !fn && !pdUrlLooksLikeHostedFileDownload(url)) return;

  if (fn) rememberCdFilename(url, fn);
  const referer = typeof details.initiator === 'string' ? details.initiator : '';
  rememberDownloadHint(details.tabId, url, fn, referer);
}

function handleDownloadHintRequest(details) {
  if (!PD_ENABLED || !details || !details.url) return;
  if (details.method !== 'GET' && details.method !== 'POST') return;
  if (details.tabId == null || details.tabId < 0) return;
  if (!pdUrlLooksLikeHostedFileDownload(details.url)) return;
  rememberDownloadHint(
    details.tabId,
    details.url,
    '',
    typeof details.initiator === 'string' ? details.initiator : ''
  );
}

function registerNetworkDownloadCaptureOnce() {
  if (g_networkCaptureRegistered || !chrome.webRequest) return;
  const types = ['xmlhttprequest', 'other', 'main_frame', 'sub_frame'];
  const filter = { urls: ['<all_urls>'], types };
  try {
    chrome.webRequest.onHeadersReceived.addListener(
      (details) => { handleDownloadHintHeaders(details); },
      filter,
      ifdWebRequestExtraInfoSpec('response')
    );
    chrome.webRequest.onBeforeRequest.addListener(
      (details) => { handleDownloadHintRequest(details); },
      filter,
      []
    );
    g_networkCaptureRegistered = true;
  } catch (e) {
    console.warn('[PD] network capture registration failed:', e);
  }
}

function utf8BytesToBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function makeRequestId() {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  } catch (_) {}
  return `pd-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function shrinkHeadersForProtocol(url, headers, filename, requestId) {
  const baseHeaders = { ...(headers || {}) };
  let json = JSON.stringify({ url, headers: baseHeaders, filename: filename || '', requestId: requestId || '' });
  const maxJson = 48000;
  if (json.length <= maxJson) return json;
  const slim = {};
  for (const k of ['User-Agent', 'Referer', 'Cookie']) {
    if (baseHeaders[k]) slim[k] = baseHeaders[k];
  }
  return JSON.stringify({ url, headers: slim, filename: filename || '', requestId: requestId || '' });
}

async function postAddDownloadToLocalBridge(url, headers, filename, requestId) {
  const payload = {
    url,
    headers: { ...(headers || {}) },
    filename: filename || '',
    requestId: requestId || ''
  };
  const body = JSON.stringify(payload);
  const ports = [];
  ports.push(PD_BRIDGE_PORT);
  if (PD_BRIDGE_PORT !== PD_DEFAULT_BRIDGE_PORT) ports.push(PD_DEFAULT_BRIDGE_PORT);
  for (const host of PD_BRIDGE_HOST_CANDIDATES) {
    for (const port of ports) {
      try {
        const resp = await fetch(`http://${host}:${port}/addDownload`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          cache: 'no-store'
        });
        if (resp && resp.ok) return true;
      } catch (_) {}
    }
  }
  return false;
}

async function openProtocolViaEphemeralTab(proto) {
  const tab = await chrome.tabs.create({ url: 'about:blank', active: false });
  if (!tab || typeof tab.id !== 'number') throw new Error('Failed to create temporary tab');
  await chrome.tabs.update(tab.id, { url: proto, active: false });
}

async function sendDownloadToAppViaProtocol(url, headers, filename) {
  try {
    const requestId = makeRequestId();
    if (await postAddDownloadToLocalBridge(url, headers, filename, requestId)) return;

    const json = shrinkHeadersForProtocol(url, headers, filename, requestId);
    const d = utf8BytesToBase64Url(json);
    const proto = PD_PROTOCOL_PREFIX + encodeURIComponent(d);
    const maxTotal = 8000;
    if (proto.length > maxTotal) {
      console.warn('[PD] protocol URL too long, skipped');
      return;
    }
    await openProtocolViaEphemeralTab(proto);
  } catch (e) {
    console.warn('[PD] protocol open failed:', e);
  }
}

function t(key, fallback) {
  try {
    const s = chrome.i18n.getMessage(key);
    return s || fallback;
  } catch (e) {
    return fallback;
  }
}

function decodeCommonFileNameEncodings(name) {
  if (typeof ifdDecodeCommonFileNameEncodings === 'function') {
    return ifdDecodeCommonFileNameEncodings(name);
  }
  if (!name || typeof name !== 'string') return '';
  let s = name.trim();
  if (!s) return '';
  if (s.includes('%')) s = s.replace(/\+/g, ' ');
  for (let i = 0; i < 3; i++) {
    if (!/%[0-9A-Fa-f]{2}/.test(s)) break;
    try {
      const next = decodeURIComponent(s);
      if (next === s) break;
      s = next;
    } catch (_) {
      break;
    }
  }
  return s;
}

function sanitizeFilename(name) {
  if (!name || typeof name !== 'string') return '';
  return decodeCommonFileNameEncodings(name)
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

function deriveFilenameFromUrl(url, fallbackBase) {
  try {
    const u = new URL(url);
    const raw = u.pathname.split('/').pop() || '';
    let decoded = raw;
    try { decoded = decodeURIComponent(raw); } catch (_) {}
    decoded = sanitizeFilename(decoded);
    if (decoded) return decoded;
  } catch (_) {}
  const base = sanitizeFilename(fallbackBase || 'download');
  return base || 'download';
}

function filenameFromLinkTextOrUrl(url, linkText) {
  const fromUrl = deriveFilenameFromUrl(url, '');
  const text = sanitizeFilename(linkText || '');
  if (!text) return fromUrl;
  if (text === sanitizeFilename(url) || (fromUrl && text === fromUrl)) return fromUrl;
  if (/\.[a-z0-9]{1,8}$/i.test(text)) return text;
  if (fromUrl && /\.[a-z0-9]{1,8}$/i.test(fromUrl)) return fromUrl;
  return text || fromUrl;
}

async function loadPrefs() {
  const local = await ifdStorageGet('local', [
    'pd_prefs',
    'pd_enabled',
    'pd_send_user_agent',
    'pd_send_cookie',
    'pd_send_referer',
    'pd_bridge_port'
  ]);
  const p = local.pd_prefs;
  if (
    p &&
    typeof p === 'object' &&
    typeof p.enabled === 'boolean' &&
    typeof p.sendUserAgent === 'boolean' &&
    typeof p.sendCookie === 'boolean'
  ) {
    const rawPort = Number(p.bridgePort || local.pd_bridge_port || PD_DEFAULT_BRIDGE_PORT);
    const bridgePort = Number.isInteger(rawPort) && rawPort >= 1 && rawPort <= 65535 ? rawPort : PD_DEFAULT_BRIDGE_PORT;
    return {
      enabled: p.enabled,
      sendUserAgent: p.sendUserAgent,
      sendCookie: p.sendCookie,
      sendReferer: typeof p.sendReferer === 'boolean' ? p.sendReferer : true,
      bridgePort
    };
  }

  let enabled = DEFAULT_PREFS.enabled;
  let sendUserAgent = DEFAULT_PREFS.sendUserAgent;
  let sendCookie = DEFAULT_PREFS.sendCookie;
  let sendReferer = DEFAULT_PREFS.sendReferer;
  let bridgePort = PD_DEFAULT_BRIDGE_PORT;

  if (typeof local.pd_enabled === 'boolean') enabled = local.pd_enabled;
  if (typeof local.pd_send_user_agent === 'boolean') sendUserAgent = local.pd_send_user_agent;
  if (typeof local.pd_send_cookie === 'boolean') sendCookie = local.pd_send_cookie;
  if (typeof local.pd_send_referer === 'boolean') sendReferer = local.pd_send_referer;
  if (Number.isInteger(local.pd_bridge_port) && local.pd_bridge_port >= 1 && local.pd_bridge_port <= 65535) {
    bridgePort = local.pd_bridge_port;
  }

  const merged = { enabled, sendUserAgent, sendCookie, sendReferer, bridgePort };
  await ifdStorageSet('local', { pd_prefs: merged, pd_bridge_port: bridgePort });
  return merged;
}

function storageLocalSet(obj) {
  return ifdStorageSet('local', obj);
}

async function refreshSettings() {
  const prefs = await loadPrefs();
  PD_ENABLED = prefs.enabled;
  PD_SEND_USER_AGENT = prefs.sendUserAgent;
  PD_SEND_COOKIE = prefs.sendCookie;
  PD_SEND_REFERER = !!prefs.sendReferer;
  PD_BRIDGE_PORT = prefs.bridgePort || PD_DEFAULT_BRIDGE_PORT;
  updateBadge();
  registerNetworkDownloadCaptureOnce();
}

let g_settingsLoadPromise = null;
function ensureSettingsFresh() {
  if (!g_settingsLoadPromise) {
    g_settingsLoadPromise = refreshSettings().finally(() => {
      g_settingsLoadPromise = null;
    });
  }
  return g_settingsLoadPromise;
}

function updateBadge() {
  const actionApi = chrome.browserAction;
  if (!actionApi) return;
  actionApi.setBadgeText({ text: PD_ENABLED ? 'ON' : 'OFF' });
  actionApi.setBadgeBackgroundColor({ color: PD_ENABLED ? '#2e7d32' : '#b71c1c' });
}

async function buildDownloadHeaders(url, tabId, referrerUrl) {
  const headers = {};
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (PD_SEND_USER_AGENT && ua) headers['User-Agent'] = ua;
  if (PD_SEND_REFERER) {
    const ref = typeof referrerUrl === 'string' ? referrerUrl.trim() : '';
    if (ref) {
      headers.Referer = ref;
    } else if (tabId !== undefined && tabId >= 0) {
      try {
        const tab = await chrome.tabs.get(tabId);
        if (tab && tab.url) headers.Referer = tab.url;
      } catch (_) {}
    }
  }
  if (PD_SEND_COOKIE) {
    const cookieHeader = await ifdBuildCookieHeader(url, referrerUrl, tabId);
    if (cookieHeader) headers.Cookie = cookieHeader;
  }
  return headers;
}

async function forwardToApp(url, headers, filename) {
  const merged = { ...(headers || {}) };
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (PD_SEND_USER_AGENT && ua) merged['User-Agent'] = ua;
  else delete merged['User-Agent'];
  if (!PD_SEND_REFERER) delete merged.Referer;
  if (!PD_SEND_COOKIE) delete merged.Cookie;
  await sendDownloadToAppViaProtocol(url, merged, filename || '');
}

async function takeoverBlobDownload(item) {
  const hint = takeRecentDownloadHint(item.tabId);
  if (!hint) return;
  const referer = hint.referer || (typeof item.referrer === 'string' ? item.referrer : '');
  const headers = await buildDownloadHeaders(hint.url, item.tabId, referer);
  const fname = hint.filename || takeCdFilename(hint.url) || deriveFilenameFromUrl(hint.url, item.filename || '');
  const downloadId = item.id;
  if (downloadId != null) {
    try {
      const cancelResult = downloadsApi().cancel(downloadId);
      if (cancelResult && typeof cancelResult.catch === 'function') {
        cancelResult.catch(() => {});
      }
    } catch (_) {}
  }
  await forwardToApp(hint.url, headers, fname);
}

function shouldAutoTakeoverDownload(url, tabId) {
  if (url.startsWith('blob:') || url.startsWith('data:')) {
    return tabId != null && tabId >= 0;
  }
  if (pdUrlLooksLikeHostedFileDownload(url)) return true;
  return g_cdFilenameByUrl.has(url);
}

function handleDownloadCreated(item) {
  if (!item || !item.url) return;
  const url = item.url;
  if (url.toLowerCase().startsWith('internetfiledownloader://')) return;
  if (!shouldTakeoverDownloadItem(item)) return;
  if (!shouldAutoTakeoverDownload(url, item.tabId)) return;
  markDownloadItemSeen(item);

  if (url.startsWith('blob:') || url.startsWith('data:')) {
    (async () => {
      try {
        await ensureSettingsFresh();
        if (!PD_ENABLED) return;
        await takeoverBlobDownload(item);
      } catch (e) {
        console.warn('[PD] blob download takeover failed:', e);
      }
    })();
    return;
  }

  const downloadId = item.id;
  if (downloadId != null) {
    try {
      const cancelResult = downloadsApi().cancel(downloadId);
      if (cancelResult && typeof cancelResult.catch === 'function') {
        cancelResult.catch(() => {});
      }
    } catch (_) {}
  }

  (async () => {
    try {
      await ensureSettingsFresh();
      if (!PD_ENABLED) return;
      const referer = typeof item.referrer === 'string' ? item.referrer : '';
      const headers = await buildDownloadHeaders(url, item.tabId, referer);
      const fname = await resolveSuggestedFilenameForDownload(item);
      await forwardToApp(url, headers, fname);
    } catch (e) {
      console.warn('[PD] download takeover failed:', e);
    }
  })();
}

function registerDownloadsTakeoverOnce() {
  if (g_downloadsListenerRegistered) return;
  g_downloadsListenerRegistered = true;
  downloadsApi().onCreated.addListener(handleDownloadCreated);
}

function createMenus() {
  if (!chrome.contextMenus) return;
  ifdRebuildContextMenus(async () => {
    await ifdCreateContextMenuItem({
      id: 'pd-download-link',
      title: t('ctx_download_link', 'Download with Internet File Downloader'),
      contexts: ['link']
    }, 'PD');
    await ifdCreateContextMenuItem({
      id: 'pd-download-media',
      title: t('ctx_download_media', 'Download media with Internet File Downloader'),
      contexts: ['image', 'video', 'audio']
    }, 'PD');
  }, 'PD');
}

function registerSettingsSyncListeners() {
  try {
    const storageApi = (typeof browser !== 'undefined' && browser.storage) ? browser.storage : chrome.storage;
    if (!storageApi || !storageApi.onChanged) return;
    storageApi.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      if (changes.pd_prefs || changes.pd_bridge_port || changes.pd_enabled) {
        refreshSettings().catch((e) => console.warn('[PD] storage.onChanged refresh failed:', e));
      }
    });
  } catch (e) {
    console.warn('[PD] storage.onChanged registration failed:', e);
  }
}

function bootstrapExtension() {
  registerDownloadsTakeoverOnce();
  registerNetworkDownloadCaptureOnce();
  registerSettingsSyncListeners();
  (async () => {
    await refreshSettings().catch((e) => console.warn('[PD] refreshSettings failed:', e));
    await initDownloadTakeoverGuard();
  })();
}

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    storageLocalSet({
      pd_prefs: { ...DEFAULT_PREFS, bridgePort: PD_DEFAULT_BRIDGE_PORT },
      pd_bridge_port: PD_DEFAULT_BRIDGE_PORT
    }).catch((e) => console.warn('[PD] install defaults failed:', e));
  }
  createMenus();
  bootstrapExtension();
});
chrome.runtime.onStartup.addListener(() => {
  bootstrapExtension();
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  (async () => {
    await ensureSettingsFresh();
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    async function headersForTargetUrl(url, includeTabReferer) {
      const headers = {};
      if (PD_SEND_USER_AGENT && ua) headers['User-Agent'] = ua;
      if (PD_SEND_REFERER && includeTabReferer && tab && tab.url) headers.Referer = tab.url;
      if (PD_SEND_COOKIE) {
        const tabId = tab && typeof tab.id === 'number' ? tab.id : undefined;
        const referer = includeTabReferer && tab && tab.url ? tab.url : '';
        const cookieHeader = await ifdBuildCookieHeader(url, referer, tabId);
        if (cookieHeader) headers.Cookie = cookieHeader;
      }
      return headers;
    }
    if (info.menuItemId === 'pd-download-link' && info.linkUrl) {
      const url = info.linkUrl;
      const headers = await headersForTargetUrl(url, true);
      const fname = filenameFromLinkTextOrUrl(url, info.linkText || '');
      await forwardToApp(url, headers, fname);
    }
    if (info.menuItemId === 'pd-download-media') {
      const url = info.srcUrl;
      if (!url) return;
      const headers = await headersForTargetUrl(url, true);
      await forwardToApp(url, headers, deriveFilenameFromUrl(url, ''));
    }
  })();
});

const actionApi = chrome.browserAction;
if (actionApi && actionApi.onClicked) {
  actionApi.onClicked.addListener(async () => {
    try {
      const prefs = await loadPrefs();
      const next = { ...prefs, enabled: !prefs.enabled };
      await storageLocalSet({ pd_prefs: next });
      await refreshSettings();
    } catch (e) {
      console.warn('[PD] toolbar toggle failed:', e);
    }
  });
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === 'pd_settings_changed') refreshSettings();
  if (msg && msg.type === 'pd_network_download_hint' && sender && sender.tab) {
    ingestDownloadHintFromContent(
      sender.tab.id,
      msg.url,
      msg.referer || sender.tab.url || '',
      msg.filename || ''
    );
  }
});

registerDownloadsTakeoverOnce();
bootstrapExtension();

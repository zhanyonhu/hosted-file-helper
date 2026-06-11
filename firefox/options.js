const APP_INFO_URL = 'https://app.zhi200bbs.com/apps/internetfiledownloader';

const DEFAULT_PREFS = {
  enabled: false,
  sendUserAgent: true,
  sendCookie: true,
  sendReferer: true
};

function tr(key, fallback) {
  try {
    const s = chrome.i18n.getMessage(key);
    return s || fallback;
  } catch (e) {
    return fallback;
  }
}

const enableEl = document.getElementById('enable');
const sendUaEl = document.getElementById('sendUa');
const sendCookieEl = document.getElementById('sendCookie');
const sendRefererEl = document.getElementById('sendReferer');
const bridgePortEl = document.getElementById('bridgePort');
const statusEl = document.getElementById('status');
const appPageEl = document.getElementById('appPage');

function applyI18n() {
  document.title = tr('optionsTitle', 'IFD Hosted File Download Helper — settings');
  document.getElementById('heading').textContent = tr('optionsTitle', 'IFD Hosted File Download Helper — settings');
  document.getElementById('intro').textContent = tr(
    'optionsIntro',
    'When enabled, matching downloads in the browser are sent to Internet File Downloader on your PC.'
  );
  document.getElementById('appNotice').textContent = tr(
    'appRequiredNotice',
    'You must install Internet File Downloader on this computer before this helper can work.'
  );
  appPageEl.textContent = tr('linkAppPage', 'Get Internet File Downloader');
  appPageEl.href = APP_INFO_URL;
  document.getElementById('labelEnable').textContent = tr(
    'labelEnable',
    'Intercept downloads automatically'
  );
  document.getElementById('hintEnable').textContent = tr(
    'hintEnable',
    'When enabled, matching browser downloads are cancelled here and handed off to the desktop app.'
  );
  document.getElementById('hintToolbar').textContent = tr(
    'hintToolbar',
    'Tip: click the toolbar icon to toggle interception without opening this page.'
  );
  document.getElementById('headingPrivacy').textContent = tr('headingPrivacy', 'Forwarded to the app');
  document.getElementById('introPrivacy').textContent = tr(
    'introPrivacy',
    'Signed-in sites may need cookies and Referer. Defaults are on for this helper; turn off only for public links you trust.'
  );
  document.getElementById('labelSendUa').textContent = tr(
    'labelSendUa',
    'Include User-Agent when sending a download to the app'
  );
  document.getElementById('hintSendUa').textContent = tr(
    'hintSendUa',
    'Recommended when the server validates browser identity.'
  );
  document.getElementById('labelSendCookie').textContent = tr(
    'labelSendCookie',
    'Include cookies when sending a download to the app'
  );
  document.getElementById('hintSendCookie').textContent = tr(
    'hintSendCookie',
    'Often required for signed-in downloads. Data is sent only to the app on this computer.'
  );
  document.getElementById('labelSendReferer').textContent = tr(
    'labelSendReferer',
    'Include Referer when sending a download to the app'
  );
  document.getElementById('hintSendReferer').textContent = tr(
    'hintSendReferer',
    'Helps the site validate the request source.'
  );
  document.getElementById('labelBridgePort').textContent = tr('labelBridgePort', 'Bridge port');
  document.getElementById('hintBridgePort').textContent = tr(
    'hintBridgePort',
    'Must match the app Browser helper port. Default is 26519.'
  );
  document.getElementById('save').textContent = tr('btnSave', 'Save');
}

async function loadPrefs() {
  const local = await chrome.storage.local.get([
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
    const bp = Number(p.bridgePort || local.pd_bridge_port || 26519);
    return {
      enabled: p.enabled,
      sendUserAgent: p.sendUserAgent,
      sendCookie: p.sendCookie,
      sendReferer: typeof p.sendReferer === 'boolean' ? p.sendReferer : true,
      bridgePort: Number.isInteger(bp) && bp >= 1 && bp <= 65535 ? bp : 26519
    };
  }

  const merged = {
    enabled: typeof local.pd_enabled === 'boolean' ? local.pd_enabled : DEFAULT_PREFS.enabled,
    sendUserAgent: typeof local.pd_send_user_agent === 'boolean' ? local.pd_send_user_agent : DEFAULT_PREFS.sendUserAgent,
    sendCookie: typeof local.pd_send_cookie === 'boolean' ? local.pd_send_cookie : DEFAULT_PREFS.sendCookie,
    sendReferer: typeof local.pd_send_referer === 'boolean' ? local.pd_send_referer : DEFAULT_PREFS.sendReferer,
    bridgePort: Number.isInteger(local.pd_bridge_port) && local.pd_bridge_port >= 1 && local.pd_bridge_port <= 65535
      ? local.pd_bridge_port
      : 26519
  };
  await chrome.storage.local.set({ pd_prefs: merged, pd_bridge_port: merged.bridgePort });
  return merged;
}

function storageLocalSet(obj) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set(obj, () => {
      const err = chrome.runtime.lastError;
      if (err) reject(new Error(err.message));
      else resolve();
    });
  });
}

async function loadSettings() {
  const prefs = await loadPrefs();
  enableEl.checked = prefs.enabled;
  sendUaEl.checked = prefs.sendUserAgent;
  sendCookieEl.checked = prefs.sendCookie;
  sendRefererEl.checked = !!prefs.sendReferer;
  bridgePortEl.value = String(prefs.bridgePort || 26519);
}

async function notifyBackground() {
  try {
    await chrome.runtime.sendMessage({ type: 'pd_settings_changed' });
  } catch (e) {}
}

applyI18n();
loadSettings().catch(() => {});

document.getElementById('save').addEventListener('click', async () => {
  const prefs = {
    enabled: !!enableEl.checked,
    sendUserAgent: !!sendUaEl.checked,
    sendCookie: !!sendCookieEl.checked,
    sendReferer: !!sendRefererEl.checked,
    bridgePort: Math.min(65535, Math.max(1, parseInt(bridgePortEl.value || '26519', 10) || 26519))
  };
  try {
    await storageLocalSet({ pd_prefs: prefs, pd_bridge_port: prefs.bridgePort });
    statusEl.textContent = tr('statusSaved', 'Saved');
    setTimeout(() => { statusEl.textContent = ''; }, 2000);
    await notifyBackground();
  } catch (e) {
    statusEl.textContent = tr('statusSaveError', 'Could not save settings. Please try again.');
    setTimeout(() => { statusEl.textContent = ''; }, 3000);
  }
});

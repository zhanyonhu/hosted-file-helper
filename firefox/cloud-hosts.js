const PD_HOST_EXCLUDE_SUFFIX = [
  'cloudflare.com',
  'cloudflare.net',
  'facebook.com',
  'fbcdn.net',
  'doubleclick.net',
  'googletagmanager.com',
  'google-analytics.com',
  'hotjar.com',
  'segment.io',
  'optimizely.com'
];

const PD_HOST_LABEL_HINT = /^(?:pan|yun|yunpan|netdisk|clouddisk|cloudpan|filepan|drive|filebox|sharebox|disk|box|sync|vault|files|file|upload|down|storage|share|docs|workdrive|quickconnect|diskstation|clouddrive|fileshare|transfer|send|wetran|hosted|download|attach)$/i;

const PD_HOST_COMPOUND_HINT = /(?:^|[.-])(?:netdisk|yunpan|cloudpan|clouddrive|cloud-drive|filedrive|sharepoint|onedrive|googledrive|fileshare|panbox|uppan|filebox|cloudstorage|filehost|uploadbox|downbox)(?:[.-]|$)/i;

const PD_DOWNLOAD_PATH_HINT = /\/file\/|\/dlink\/|\/download\/|\/share\/|\/rest\/file\/|\/api\/download\/|\/getfile\/|response-content-disposition|content-disposition|presign|signature|getDownloadUrl|downloadUrl|\/attach\/|\/attachment\/|\/fs\/|\/objects\/|\/storage\/|\/blob\/|X-Amz-|x-oss-/i;

const PD_FILE_EXT = /\.(zip|rar|7z|tar|gz|bz2|xz|mp4|mkv|avi|mov|wmv|flv|webm|mp3|flac|wav|aac|apk|exe|msi|dmg|pkg|pdf|doc|docx|xls|xlsx|ppt|pptx|iso|img|bin|torrent|epub|mobi|cbz|cbr|psd|ai|sketch|deb|rpm)(\?|$)/i;

function pdHostIsExcluded(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (!h) return true;
  for (let i = 0; i < PD_HOST_EXCLUDE_SUFFIX.length; i++) {
    const suffix = PD_HOST_EXCLUDE_SUFFIX[i];
    if (h === suffix || h.endsWith('.' + suffix)) return true;
  }
  return false;
}

function pdHostnameLooksLikeFileHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (!h || h === 'localhost' || pdHostIsExcluded(h)) return false;
  if (PD_HOST_COMPOUND_HINT.test(h)) return true;
  const labels = h.split('.');
  for (let i = 0; i < labels.length; i++) {
    if (PD_HOST_LABEL_HINT.test(labels[i])) return true;
  }
  return false;
}

function pdUrlHasFileDownloadSignals(pathname, search) {
  const pq = String(pathname || '') + String(search || '');
  if (PD_DOWNLOAD_PATH_HINT.test(pq)) return true;
  return PD_FILE_EXT.test(String(pathname || ''));
}

function pdUrlLooksLikeHostedFileDownload(url) {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('blob:') || url.startsWith('data:')) return false;
  if (!(url.startsWith('http://') || url.startsWith('https://'))) return false;
  try {
    const u = new URL(url);
    if (pdHostIsExcluded(u.hostname)) return false;
    if (!pdUrlHasFileDownloadSignals(u.pathname, u.search)) return false;
    if (pdHostnameLooksLikeFileHost(u.hostname)) return true;
    return PD_DOWNLOAD_PATH_HINT.test(u.pathname + u.search);
  } catch (_) {
    return false;
  }
}

function pdShouldReportNetworkUrl(url) {
  return pdUrlLooksLikeHostedFileDownload(url);
}

function pdIsTakeoverCandidateUrl(url) {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('blob:') || url.startsWith('data:')) return true;
  return pdUrlLooksLikeHostedFileDownload(url);
}

function pdUrlLooksLikeCloudDownload(url) {
  return pdUrlLooksLikeHostedFileDownload(url);
}

function pdIsCloudDriveUrl(url) {
  return pdIsTakeoverCandidateUrl(url);
}

function pdHostnameMatchesCloudDrive(hostname) {
  return pdHostnameLooksLikeFileHost(hostname);
}

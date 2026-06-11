# IFD Hosted File Download Helper

Browser companion for [Internet File Downloader](https://app.zhi200bbs.com/apps/internetfiledownloader) on Windows. Sends downloads from Chrome, Edge, or Firefox to the desktop app on your PC.

## Languages

| | |
|--|--|
| English | [README.en.md](README.en.md) |
| 简体中文 | [README.zh_CN.md](README.zh_CN.md) |
| 繁體中文 | [README.zh_TW.md](README.zh_TW.md) |
| More | [README.es.md](README.es.md) … [README.fil.md](README.fil.md) |

## Before you start

1. Install and run **Internet File Downloader** on your PC: https://app.zhi200bbs.com/apps/internetfiledownloader  
2. In the desktop app, keep the **browser helper / bridge** enabled (default port **26519**).

## Install — Google Chrome

1. Download or clone this repository.  
2. Open `chrome://extensions` in Chrome.  
3. Turn on **Developer mode** (top-right).  
4. Click **Load unpacked** and select the **`chromium`** folder inside this project.  
5. Pin the extension on the toolbar. Click its icon until the badge shows **ON** (green).

## Install — Microsoft Edge

1. Download or clone this repository.  
2. Open `edge://extensions` in Edge.  
3. Turn on **Developer mode** (left sidebar).  
4. Click **Load unpacked** and select the **`chromium`** folder inside this project.  
5. Pin the extension. Click its icon until the badge shows **ON**.

## Install — Mozilla Firefox

1. Download or clone this repository.  
2. Open `about:debugging#/runtime/this-firefox` in Firefox.  
3. Click **Load Temporary Add-on…** and choose **`firefox/manifest.json`** in this project.  
4. The add-on works until you quit Firefox. Repeat step 3 after a restart if needed.  
5. Click the extension icon and turn interception **ON** (or open **Settings** from the extension menu).

> **Folder:** use `chromium/` for Chrome and Edge; use `firefox/` for Firefox only.

## Daily use

- **ON** — matching browser downloads are sent to Internet File Downloader on this PC.  
- **OFF** — the browser handles downloads normally.  
- **Right-click** a link or image → **Download with Internet File Downloader**.  
- **Settings** (extension options) — bridge port, Cookie / Referer / User-Agent (on by default for signed-in sites).

## License

GPL-3.0 — [LICENSE](LICENSE). Privacy: [github/PRIVACY.md](github/PRIVACY.md).

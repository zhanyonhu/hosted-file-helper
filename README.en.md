# IFD Hosted File Download Helper

Sends file downloads from your browser to [Internet File Downloader](https://app.zhi200bbs.com/apps/internetfiledownloader) on your PC.

## Folders

- `chromium/` — Chrome / Edge (Manifest V3)  
- `firefox/` — Firefox (Manifest V2)  
- `github/` — privacy and publisher notes  

## Before you start

1. Install and run the desktop app: https://app.zhi200bbs.com/apps/internetfiledownloader  
2. Keep the desktop **browser helper / bridge** running (default port **26519**).

## Install — Google Chrome

1. Download or clone this repository.  
2. Open `chrome://extensions`.  
3. Enable **Developer mode**.  
4. Click **Load unpacked** and select the **`chromium`** folder.  
5. Pin the extension. Click the toolbar icon until the badge is **ON**.

## Install — Microsoft Edge

1. Download or clone this repository.  
2. Open `edge://extensions`.  
3. Enable **Developer mode**.  
4. Click **Load unpacked** and select the **`chromium`** folder.  
5. Pin the extension. Click the toolbar icon until the badge is **ON**.

## Install — Mozilla Firefox

1. Download or clone this repository.  
2. Open `about:debugging#/runtime/this-firefox`.  
3. Click **Load Temporary Add-on…** and select **`firefox/manifest.json`**.  
4. The add-on is removed when Firefox exits; load it again after a restart if needed.  
5. Turn interception **ON** via the toolbar icon or extension settings.

## Daily use

- Toolbar **ON** / **OFF** toggles automatic handoff.  
- Right-click a link or media → **Download with Internet File Downloader**.  
- Open extension **Settings** to adjust bridge port and optional headers (Cookie, Referer, User-Agent).

## License

GPL-3.0 — [LICENSE](LICENSE). See [github/PRIVACY.md](github/PRIVACY.md).

[README.md](README.md) — other languages

# IFD 線上檔案下載助手

將瀏覽器中的檔案下載轉交給本機 [Internet File Downloader](https://app.zhi200bbs.com/apps/internetfiledownloader)。

## 使用前準備

1. 安裝並執行桌面版：https://app.zhi200bbs.com/apps/internetfiledownloader  
2. 在桌面版保持 **瀏覽器助手 / 橋接** 已開啟（預設埠 **26519**）。

## 安裝 — Google Chrome

1. 下載或克隆本儲存庫。  
2. 在 Chrome 開啟 `chrome://extensions`。  
3. 開啟右上角 **開發人員模式**。  
4. 點 **載入未封裝項目**，選擇本專案下的 **`chromium`** 資料夾。  
5. 將擴充功能釘選到工具列，點圖示直到徽章為 **ON**。

## 安裝 — Microsoft Edge

1. 下載或克隆本儲存庫。  
2. 在 Edge 開啟 `edge://extensions`。  
3. 開啟左側 **開發人員模式**。  
4. 點 **載入解壓縮的擴充功能**，選擇 **`chromium`** 資料夾。  
5. 釘選擴充功能，點工具列圖示直到徽章為 **ON**。

## 安裝 — Mozilla Firefox

1. 下載或克隆本儲存庫。  
2. 在 Firefox 開啟 `about:debugging#/runtime/this-firefox`。  
3. 點 **臨時載入附加元件…**，選擇 **`firefox/manifest.json`**。  
4. 結束 Firefox 後臨時元件會移除，重啟後請重複第 3 步。  
5. 點擴充功能圖示開啟攔截，或從選單開啟 **設定**。

> Chrome / Edge 使用 `chromium/`；Firefox 使用 `firefox/`。

## 日常使用

- **ON** — 符合條件的下載轉交給本機 Internet File Downloader。  
- **OFF** — 由瀏覽器正常下載。  
- 在連結或媒體上 **右鍵** → **使用 Internet File Downloader 下載**。  
- 在 **設定** 中可調整橋接埠與 Cookie / Referer / User-Agent。

## 協議

GPL-3.0 — [LICENSE](LICENSE)。隱私說明：[github/PRIVACY.md](github/PRIVACY.md)。

[README.md](README.md) — 其他語言

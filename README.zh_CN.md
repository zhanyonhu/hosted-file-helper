# IFD 在线文件下载助手

将浏览器中的文件下载转交给本机 [Internet File Downloader](https://app.zhi200bbs.com/apps/internetfiledownloader)。

## 使用前准备

1. 安装并运行桌面端：https://app.zhi200bbs.com/apps/internetfiledownloader  
2. 在桌面端保持 **浏览器助手 / 桥接** 已开启（默认端口 **26519**）。

## 安装 — Google Chrome

1. 下载或克隆本仓库。  
2. 在 Chrome 地址栏打开 `chrome://extensions`。  
3. 打开右上角 **开发者模式**。  
4. 点击 **加载已解压的扩展程序**，选择本项目下的 **`chromium`** 文件夹。  
5. 将扩展固定到工具栏，点击图标直至徽章显示 **ON**（已开启）。

## 安装 — Microsoft Edge

1. 下载或克隆本仓库。  
2. 在 Edge 地址栏打开 `edge://extensions`。  
3. 打开左侧 **开发人员模式**。  
4. 点击 **加载解压缩的扩展**，选择本项目下的 **`chromium`** 文件夹。  
5. 固定扩展，点击工具栏图标直至徽章为 **ON**。

## 安装 — Mozilla Firefox

1. 下载或克隆本仓库。  
2. 在 Firefox 地址栏打开 `about:debugging#/runtime/this-firefox`。  
3. 点击 **临时载入附加组件…**，选择本项目 **`firefox/manifest.json`**。  
4. 临时附加组件在退出 Firefox 后失效，重启浏览器后需重复第 3 步。  
5. 点击扩展图标开启拦截，或在扩展菜单中打开 **设置**。

> **说明：** Chrome / Edge 使用 `chromium/` 目录；Firefox 使用 `firefox/` 目录。

## 日常使用

- **ON** — 符合条件的浏览器下载将转交给本机 Internet File Downloader。  
- **OFF** — 由浏览器正常下载。  
- 在链接或图片上 **右键** → **使用 Internet File Downloader 下载**。  
- 在扩展 **设置** 中可调整桥接端口、Cookie / Referer / User-Agent（登录态站点建议保持默认开启）。

## 协议

GPL-3.0 — [LICENSE](LICENSE)。隐私说明：[github/PRIVACY.md](github/PRIVACY.md)。

[README.md](README.md) — 其他语言

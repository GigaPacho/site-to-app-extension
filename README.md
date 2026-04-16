# Site to App — Chrome Extension

Install any website as a desktop app with desktop shortcuts and taskbar pinning.

---

## Installation

### Load the extension in Chrome / Edge / Brave / Chromium

1. Open Chrome and go to: `chrome://extensions`
2. Enable **Developer mode** (toggle in the top-right corner)
3. Click **"Load unpacked"**
4. Select the `site-to-app-extension` folder
5. The extension icon appears in your toolbar ✓

---

## How to use

1. **Navigate** to any website you want to install
2. **Click the extension icon** in the toolbar
3. **Edit the app name** and choose a theme color if you want
4. Toggle **Desktop**, **Taskbar**, and **App Mode** options
5. Click **"Install as App"**
6. A new tab opens with the app wrapper

### In the app wrapper tab:

**Method A — Chrome install prompt (recommended)**
- Look for the **⊕ install icon** in the address bar (right side)
- Click it → "Install"
- Chrome opens the site in its own frameless window
- **Right-click** the app in your taskbar → **"Pin to taskbar"**
- For a desktop shortcut: in the installed app window, go to the Chrome menu (⋮) → "More tools" → "Create shortcut"

**Method B — Manual shortcut (Windows)**
- After installing, find the app in `chrome://apps`
- Right-click the app → **"Create shortcuts"**
- Choose Desktop / Application menu

---

## How it works

- The extension reads the active tab's URL, title, and theme color
- It generates a **PWA-compatible wrapper page** (`app.html`) with:
  - A dynamic `manifest.json` (injected as a blob URL)
  - An inline **Service Worker** for installability
  - An `<iframe>` that loads your target URL
  - A minimal navigation toolbar (back / forward / reload)
- Chrome's built-in PWA install flow handles the OS-level integration (desktop icon, taskbar, Start menu)

---

## Files

```
site-to-app-extension/
├── manifest.json       Chrome extension manifest (MV3)
├── popup.html          Extension popup UI
├── popup.js            Popup logic
├── app.html            PWA wrapper (gets installed as the app)
├── background.js       Extension service worker
├── content.js          Page metadata reader
└── icons/
    ├── icon16.png
    ├── icon32.png
    ├── icon48.png
    └── icon128.png
```

---

## Notes

- **X-Frame-Options / CSP**: Some sites block iframe embedding (e.g. Google, Facebook). 
  For those, the iframe will show a blank page. As a workaround, you can use Chrome's 
  `--disable-web-security` flag (development only) or use the direct URL shortcut approach.
  
- **Taskbar pinning** is handled by the OS after Chrome installs the PWA. 
  Right-click the running app in the taskbar to pin it permanently.

- **Tested on**: Chrome 120+, Edge 120+, Brave, Vivaldi

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Install icon (⊕) not showing in address bar | Make sure the Service Worker registered. Try refreshing the app page. |
| Iframe shows blank / error | The site blocks framing. Use the taskbar shortcut to open the URL directly instead. |
| Extension not loading | Check `chrome://extensions` for errors. Make sure all files are present. |

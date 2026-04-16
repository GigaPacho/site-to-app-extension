// popup.js
const $ = id => document.getElementById(id);
let currentTab = null;

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTab = tab;

  if (tab && tab.url && !tab.url.startsWith('chrome://') && !tab.url.startsWith('chrome-extension://')) {
    const url = new URL(tab.url);
    $('siteName').textContent = tab.title || url.hostname;
    $('siteUrl').textContent = url.origin;
    $('appName').value = tab.title || url.hostname;

    const favicon = `https://www.google.com/s2/favicons?sz=64&domain_url=${url.origin}`;
    const img = document.createElement('img');
    img.src = favicon; img.onerror = () => {};
    $('faviconWrap').innerHTML = '';
    $('faviconWrap').appendChild(img);

    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => document.querySelector('meta[name="theme-color"]')?.getAttribute('content') || null
    }).then(r => {
      const c = r?.[0]?.result;
      if (c && /^#[0-9a-f]{6}$/i.test(c)) { $('colorPicker').value = c; $('colorText').value = c; }
    }).catch(() => {});
  } else {
    $('siteName').textContent = 'No active webpage';
    $('siteUrl').textContent = 'Navigate to a website first';
    $('installBtn').disabled = true;
    $('installBtn').style.opacity = '0.4';
  }
  renderApps();
}

$('colorPicker').addEventListener('input', e => { $('colorText').value = e.target.value; });
$('colorText').addEventListener('input', e => {
  if (/^#[0-9a-f]{6}$/i.test(e.target.value)) $('colorPicker').value = e.target.value;
});

// ── Install = generate launcher files ────────────────────────────────────────

$('installBtn').addEventListener('click', async () => {
  if (!currentTab) return;

  const url      = new URL(currentTab.url);
  const appName  = $('appName').value.trim() || url.hostname;
  const startUrl = currentTab.url;
  const safeName = appName.replace(/[^a-z0-9 _\-]/gi, '_');

  const appData = {
    id: `app_${Date.now()}`,
    name: appName,
    url: url.origin,
    startUrl,
    favicon: `https://www.google.com/s2/favicons?sz=64&domain_url=${url.origin}`,
    themeColor: $('colorText').value || '#ffffff',
    installedAt: Date.now()
  };

  $('installBtn').classList.add('loading');
  $('installBtn').disabled = true;

  try {
    await saveApp(appData);
    downloadLauncher(safeName, startUrl);
    showInstructions(appName);
    renderApps();
  } catch (err) {
    showToast('Error: ' + err.message, true);
  } finally {
    $('installBtn').classList.remove('loading');
    $('installBtn').disabled = false;
  }
});

// ── Generate and download launcher files ─────────────────────────────────────

function downloadLauncher(safeName, url) {
  // A .bat file that finds Chrome/Chromium/Edge and launches --app=URL
  // --app= opens a frameless window with no tabs/addressbar, just like a native app
  const bat = `@echo off
:: ${safeName} — created by Site to App extension
:: Double-click to open, then right-click the taskbar icon to pin it.

set URL=${url}
set APP_NAME=${safeName}

:: Try common Chrome / Chromium / Edge locations
set BROWSERS=^
  "%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe" ^
  "%PROGRAMFILES%\\Google\\Chrome\\Application\\chrome.exe" ^
  "%PROGRAMFILES(X86)%\\Google\\Chrome\\Application\\chrome.exe" ^
  "%LOCALAPPDATA%\\Chromium\\Application\\chrome.exe" ^
  "%PROGRAMFILES%\\Chromium\\Application\\chrome.exe" ^
  "%LOCALAPPDATA%\\Microsoft\\Edge\\Application\\msedge.exe" ^
  "%PROGRAMFILES%\\Microsoft\\Edge\\Application\\msedge.exe"

for %%B in (${getBrowserPaths()}) do (
  if exist %%B (
    start "" %%B --app=%URL% --name="%APP_NAME%"
    exit /b 0
  )
)

:: Fallback: open in default browser
start "" %URL%
`;

  // Simpler, more reliable version
  const batClean = `@echo off
setlocal

set "TARGET_URL=${url}"
set "APP_NAME=${safeName}"

:: Find browser — check common paths
for %%P in (
  "%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe"
  "%PROGRAMFILES%\\Google\\Chrome\\Application\\chrome.exe"
  "%PROGRAMFILES(X86)%\\Google\\Chrome\\Application\\chrome.exe"
  "%LOCALAPPDATA%\\Chromium\\Application\\chrome.exe"
  "%PROGRAMFILES%\\Chromium\\Application\\chrome.exe"
  "%LOCALAPPDATA%\\Microsoft\\Edge\\Application\\msedge.exe"
  "%PROGRAMFILES(X86)%\\Microsoft\\Edge\\Application\\msedge.exe"
) do (
  if exist %%P (
    start "" %%P --app="%TARGET_URL%"
    exit /b
  )
)

echo Could not find Chrome, Chromium, or Edge.
echo Opening in default browser instead...
start "" "%TARGET_URL%"
pause
`;

  const blob = new Blob([batClean], { type: 'application/octet-stream' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = safeName + '.bat';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

function getBrowserPaths() {
  // Used as inline for-loop items in bat — not needed in new version
  return '';
}

function showInstructions(appName) {
  const existing = document.getElementById('install-panel');
  if (existing) existing.remove();

  const panel = document.createElement('div');
  panel.id = 'install-panel';
  panel.style.cssText = `
    background:#16171a; border:1px solid #2a2b31; border-radius:10px;
    padding:14px; margin-bottom:14px;
  `;

  const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

  panel.innerHTML = `
    <div style="font-family:'Syne',sans-serif;font-size:11px;font-weight:800;
      color:#7cffd4;margin-bottom:10px;letter-spacing:0.4px;">
      ✓ ${esc(appName)}.bat downloaded
    </div>
    <div style="font-size:11px;color:#9b9daa;line-height:2;">
      <b style="color:#e8e9f0;">To create a Desktop icon + Taskbar pin:</b><br>
      <b style="color:#7cffd4;">1.</b> Move the <b style="color:#e8e9f0">.bat file</b> to your Desktop<br>
      <b style="color:#7cffd4;">2.</b> Double-click it — app opens in its own window<br>
      <b style="color:#7cffd4;">3.</b> Right-click its <b style="color:#e8e9f0">taskbar icon</b> → <b style="color:#7cffd4">Pin to taskbar</b> ✓<br>
      <b style="color:#7cffd4;">4.</b> Optional: right-click the .bat →
        <b style="color:#e8e9f0">Send to → Desktop (shortcut)</b>
    </div>
    <div style="margin-top:10px;font-size:10px;color:#6b6d7a;line-height:1.5;
      padding-top:8px;border-top:1px solid #2a2b31;">
      💡 Works with Chrome, Chromium, and Edge.<br>
      Opens frameless — just like a native app.
    </div>
  `;

  const body = document.querySelector('.body');
  const divider = body.querySelector('.divider');
  body.insertBefore(panel, divider);
}

// ── Storage ───────────────────────────────────────────────────────────────────

async function saveApp(appData) {
  return new Promise(resolve => {
    chrome.storage.local.get('apps', data => {
      const apps = (data.apps || []).filter(a => a.url !== appData.url);
      apps.push(appData);
      chrome.storage.local.set({ apps }, resolve);
    });
  });
}

async function removeApp(id) {
  return new Promise(resolve => {
    chrome.storage.local.get('apps', data => {
      chrome.storage.local.set({ apps: (data.apps||[]).filter(a=>a.id!==id) }, resolve);
    });
  });
}

async function getApps() {
  return new Promise(resolve => {
    chrome.storage.local.get('apps', data => resolve(data.apps || []));
  });
}

// ── Render apps ───────────────────────────────────────────────────────────────

async function renderApps() {
  const apps = await getApps();
  const list = $('appsList');

  if (!apps.length) {
    list.innerHTML = '<div class="empty-state">No apps installed yet</div>';
    return;
  }

  list.innerHTML = '';
  apps.slice().reverse().forEach(app => {
    const item = document.createElement('div');
    item.className = 'app-item';
    item.innerHTML = `
      <div class="app-item-icon">
        <img src="${app.favicon}" onerror="this.style.display='none'" />
      </div>
      <div class="app-item-info">
        <div class="app-item-name">${escapeHtml(app.name)}</div>
        <div class="app-item-url">${escapeHtml(app.url)}</div>
      </div>
      <div class="app-item-actions">
        <button class="icon-btn" title="Re-download .bat" data-id="${app.id}" data-action="download">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
        </button>
        <button class="icon-btn danger" title="Remove" data-id="${app.id}" data-action="remove">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
            <path d="M10 11v6"/><path d="M14 11v6"/>
          </svg>
        </button>
      </div>
    `;
    list.appendChild(item);
  });

  list.querySelectorAll('[data-action]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const { id, action } = btn.dataset;
      const apps = await getApps();
      const app = apps.find(a => a.id === id);
      if (action === 'remove') { await removeApp(id); renderApps(); showToast('Removed'); }
      else if (action === 'download' && app) {
        const safeName = app.name.replace(/[^a-z0-9 _\-]/gi, '_');
        downloadLauncher(safeName, app.startUrl);
        showToast('Downloaded ' + safeName + '.bat');
      }
    });
  });
}

function showToast(msg, isError = false) {
  const t = $('toast');
  t.textContent = msg;
  t.style.borderColor = isError ? 'var(--danger)' : 'var(--accent)';
  t.style.color = isError ? 'var(--danger)' : 'var(--accent)';
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3200);
}

function escapeHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

init();

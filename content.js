// content.js — runs at document_start in extension world
(function () {
  if (window !== window.top) return;
  if (window.__s2aContentLoaded) return;
  window.__s2aContentLoaded = true;

  // ── Inject prompt-hook.js into MAIN world immediately ──────────────────────
  // This must happen before any page scripts run so we capture beforeinstallprompt
  var script = document.createElement('script');
  script.src = chrome.runtime.getURL('prompt-hook.js');
  script.onload = function () { script.remove(); };
  (document.head || document.documentElement).appendChild(script);

  // ── Listen for signals from MAIN world ─────────────────────────────────────
  window.addEventListener('__s2a_prompt_ready', function () {
    chrome.runtime.sendMessage({ type: 'INSTALL_PROMPT_READY', url: location.href });
    // Light up the overlay button if showing
    enableOverlayButton();
  });

  window.addEventListener('__s2a_app_installed', function () {
    chrome.runtime.sendMessage({ type: 'APP_INSTALLED', url: location.href });
    var overlay = document.getElementById('__site-to-app-overlay');
    if (overlay) {
      var s = document.getElementById('__s2a-status');
      var b = document.getElementById('__s2a-btn');
      if (s) s.innerHTML = '✓ Installed! Right-click taskbar icon → <b style="color:#7cffd4">Pin to taskbar</b>';
      if (b) { b.textContent = '✓ Done'; b.style.background = '#7cffd4'; }
      setTimeout(function () { overlay.remove(); }, 4000);
    }
  });

  function enableOverlayButton() {
    var btn = document.getElementById('__s2a-btn');
    var status = document.getElementById('__s2a-status');
    if (btn) {
      btn.style.opacity = '1';
      btn.style.pointerEvents = 'auto';
      btn.style.cursor = 'pointer';
    }
    if (status) {
      status.innerHTML = '✓ Ready! Click <b style="color:#e8e9f0">Install App</b> below.';
    }
  }

  // ── Message handler from popup ──────────────────────────────────────────────
  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (msg.type === 'INJECT_MANIFEST') {
      injectManifest(msg.appData);
      sendResponse({ ok: true });
    }
    if (msg.type === 'SHOW_OVERLAY') {
      showOverlay(msg.appData);
      sendResponse({ ok: true });
    }
    if (msg.type === 'REMOVE_OVERLAY') {
      var o = document.getElementById('__site-to-app-overlay');
      if (o) o.remove();
      sendResponse({ ok: true });
    }
  });

  function injectManifest(appData) {
    // Remove existing manifest
    var existing = document.querySelector('link[rel="manifest"]');
    if (existing) existing.remove();

    var origin = location.origin;
    var manifest = {
      name: appData.name,
      short_name: appData.name.substring(0, 12),
      description: appData.name + ' — Site to App',
      start_url: appData.startUrl || location.href,
      scope: origin + '/',
      display: 'standalone',
      orientation: 'any',
      background_color: appData.themeColor || '#ffffff',
      theme_color: appData.themeColor || '#ffffff',
      icons: [
        { src: 'https://www.google.com/s2/favicons?sz=192&domain_url=' + origin, sizes: '192x192', type: 'image/png' },
        { src: 'https://www.google.com/s2/favicons?sz=512&domain_url=' + origin, sizes: '512x512', type: 'image/png' }
      ]
    };

    var blob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
    var link = document.createElement('link');
    link.rel = 'manifest';
    link.href = URL.createObjectURL(blob);
    document.head.appendChild(link);

    // Chrome won't re-fire beforeinstallprompt after manifest swap,
    // but the hook in MAIN world already captured it earlier if it fired.
  }

  function doInstall() {
    // Access prompt from MAIN world
    var prompt = window.__s2aPrompt;
    if (!prompt) {
      var status = document.getElementById('__s2a-status');
      if (status) status.innerHTML =
        'Install prompt unavailable.<br>' +
        'Use <b style="color:#e8e9f0">⋮ → Save and share → Create shortcut…</b><br>' +
        'and check <b style="color:#7cffd4">☑ Open as window</b>.';
      return;
    }

    var btn = document.getElementById('__s2a-btn');
    if (btn) { btn.textContent = 'Installing…'; btn.style.pointerEvents = 'none'; }

    var captured = prompt;
    window.__s2aPrompt = null;

    captured.prompt();
    captured.userChoice.then(function (result) {
      var status = document.getElementById('__s2a-status');
      var b = document.getElementById('__s2a-btn');
      if (result.outcome === 'accepted') {
        if (b) b.textContent = '✓ Installed!';
        if (status) status.innerHTML = 'Desktop icon created ✓<br>Right-click taskbar icon → <b style="color:#7cffd4">Pin to taskbar</b>';
        setTimeout(function () {
          var o = document.getElementById('__site-to-app-overlay');
          if (o) o.remove();
        }, 4000);
      } else {
        if (b) { b.textContent = '⊕ Install App'; b.style.pointerEvents = 'auto'; }
        if (status) status.textContent = 'Cancelled. Click again to retry.';
      }
    }).catch(function (err) {
      var b = document.getElementById('__s2a-btn');
      if (b) { b.textContent = '⊕ Install App'; b.style.pointerEvents = 'auto'; }
      console.warn('S2A install error:', err);
    });
  }

  function showOverlay(appData) {
    var existing = document.getElementById('__site-to-app-overlay');
    if (existing) existing.remove();

    var el = document.createElement('div');
    el.id = '__site-to-app-overlay';
    el.setAttribute('style', [
      'position:fixed', 'bottom:24px', 'right:24px',
      'z-index:2147483647',
      'background:#0d0d0f',
      'border:1.5px solid #2a2b31',
      'border-radius:14px',
      'padding:14px 16px',
      'display:flex', 'flex-direction:column', 'gap:10px',
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
      'box-shadow:0 8px 40px rgba(0,0,0,0.6)',
      'width:280px', 'box-sizing:border-box',
    ].join(';'));

    // Header
    var header = document.createElement('div');
    header.setAttribute('style', 'display:flex;align-items:center;gap:10px;');

    var favImg = document.createElement('img');
    favImg.src = 'https://www.google.com/s2/favicons?sz=32&domain_url=' + location.origin;
    favImg.setAttribute('style', 'width:24px;height:24px;border-radius:5px;flex-shrink:0;');

    var titleWrap = document.createElement('div');
    titleWrap.setAttribute('style', 'flex:1;min-width:0;');

    var titleEl = document.createElement('div');
    titleEl.setAttribute('style', 'font-size:13px;font-weight:700;color:#e8e9f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;');
    titleEl.textContent = appData.name;

    var subtitleEl = document.createElement('div');
    subtitleEl.setAttribute('style', 'font-size:11px;color:#6b6d7a;margin-top:1px;');
    subtitleEl.textContent = 'Installing as app…';

    titleWrap.appendChild(titleEl);
    titleWrap.appendChild(subtitleEl);

    var closeBtn = document.createElement('button');
    closeBtn.setAttribute('style', 'background:none;border:none;color:#6b6d7a;cursor:pointer;font-size:20px;line-height:1;padding:0;flex-shrink:0;');
    closeBtn.textContent = '×';
    closeBtn.onclick = function () { el.remove(); };

    header.appendChild(favImg);
    header.appendChild(titleWrap);
    header.appendChild(closeBtn);

    // Status
    var statusEl = document.createElement('div');
    statusEl.id = '__s2a-status';
    statusEl.setAttribute('style', 'font-size:12px;color:#6b6d7a;line-height:1.6;');
    statusEl.textContent = 'Waiting for install prompt…';

    // Install button
    var installBtn = document.createElement('button');
    installBtn.id = '__s2a-btn';
    installBtn.setAttribute('style', [
      'background:#7cffd4', 'border:none', 'border-radius:8px',
      'color:#000000', 'font-weight:700', 'font-size:13px',
      'padding:11px', 'width:100%',
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
      'transition:opacity 0.2s',
      'opacity:0.35',
      'pointer-events:none',
      'cursor:default',
    ].join(';'));
    installBtn.textContent = '⊕ Install App';
    installBtn.onclick = function (e) { e.stopPropagation(); doInstall(); };

    // If prompt already captured before overlay was shown, enable immediately
    if (window.__s2aPrompt) {
      installBtn.style.opacity = '1';
      installBtn.style.pointerEvents = 'auto';
      installBtn.style.cursor = 'pointer';
      statusEl.innerHTML = '✓ Ready! Click <b style="color:#e8e9f0">Install App</b> below.';
    }

    // Tip
    var tipEl = document.createElement('div');
    tipEl.setAttribute('style', 'font-size:10px;color:#6b6d7a;line-height:1.5;padding-top:6px;border-top:1px solid #1e1f24;');
    tipEl.innerHTML = 'After installing: right-click the app in your taskbar → <b style="color:#9b9daa">Pin to taskbar</b>';

    el.appendChild(header);
    el.appendChild(statusEl);
    el.appendChild(installBtn);
    el.appendChild(tipEl);

    document.documentElement.appendChild(el);
  }

}());

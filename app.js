(function () {
  // ── Read params from URL ────────────────────────────────────────────────────
  var params     = new URLSearchParams(location.search);
  var targetUrl  = params.get('url')   || '';
  var appName    = params.get('name')  || '';
  var themeColor = params.get('color') || '#000000';

  // ── If params missing, look up from storage by this page's URL ─────────────
  // This happens when Chrome launches the installed shortcut — the start_url
  // stored in the manifest is this extension page (with its params), so params
  // will be present. But as a safety net we also store in chrome.storage.
  if (!targetUrl) {
    chrome.storage.local.get('apps', function (data) {
      var apps = data.apps || [];
      // Find the app whose stored startUrl we should use — fall back to first
      if (apps.length > 0) {
        var app = apps[apps.length - 1];
        launch(app.startUrl, app.name, app.themeColor);
      } else {
        document.getElementById('nm').textContent = 'No app configured';
      }
    });
    return;
  }

  launch(targetUrl, appName, themeColor);

  function launch(url, name, color) {
    var origin = (function () {
      try { return new URL(url).origin; } catch (e) { return url; }
    }());
    var faviconUrl = 'https://www.google.com/s2/favicons?sz=128&domain_url=' + origin;

    // ── Splash UI ─────────────────────────────────────────────────────────────
    document.title = name || url;
    var themeMeta = document.getElementById('theme-color-meta');
    if (themeMeta) themeMeta.content = color;
    var nmEl = document.getElementById('nm');
    if (nmEl) nmEl.textContent = name || url;
    var favImg = document.getElementById('fav');
    if (favImg) {
      favImg.onerror = function () { favImg.style.display = 'none'; };
      favImg.src = faviconUrl;
    }

    // ── Build manifest with the FULL extension URL including params ───────────
    // start_url MUST be this same extension page URL (same origin = same scope).
    // Chrome will re-launch this page → it reads params → redirects to real URL.
    var thisPageUrl = location.href; // chrome-extension://...app.html?url=...&name=...

    var manifest = {
      name: name || url,
      short_name: (name || url).substring(0, 12),
      description: (name || url) + ' — Site to App',
      start_url: thisPageUrl,
      scope: thisPageUrl,
      display: 'standalone',
      orientation: 'any',
      background_color: color,
      theme_color: color,
      icons: [
        { src: faviconUrl,
          sizes: '64x64',   type: 'image/png', purpose: 'any maskable' },
        { src: 'https://www.google.com/s2/favicons?sz=192&domain_url=' + origin,
          sizes: '192x192', type: 'image/png' },
        { src: 'https://www.google.com/s2/favicons?sz=512&domain_url=' + origin,
          sizes: '512x512', type: 'image/png' }
      ]
    };

    var blob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
    var manifestLink = document.getElementById('manifest-link');
    if (manifestLink) manifestLink.href = URL.createObjectURL(blob);

    // ── Service worker ────────────────────────────────────────────────────────
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register(chrome.runtime.getURL('sw.js'), { scope: './' })
        .catch(function (e) { console.warn('SW:', e); });
    }

    // ── Navigate to real site ─────────────────────────────────────────────────
    // Give Chrome ~1s to register the manifest so the ⊕ install button appears
    // before we redirect. After install, Chrome uses start_url (this page) which
    // redirects back here, reads params, and goes to the real URL again.
    setTimeout(function () {
      location.replace(url);
    }, 1000);
  }

}());

// prompt-hook.js
// Runs in MAIN world (page context) — intercepts beforeinstallprompt
// before the page's own scripts can consume it.
(function () {
  if (window.__s2aHooked) return;
  window.__s2aHooked = true;
  window.__s2aPrompt = null;

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    window.__s2aPrompt = e;
    // Signal to content script world via custom event
    window.dispatchEvent(new CustomEvent('__s2a_prompt_ready'));
  }, true); // capture phase — runs before any other listener

  window.addEventListener('appinstalled', function () {
    window.dispatchEvent(new CustomEvent('__s2a_app_installed'));
  });
})();

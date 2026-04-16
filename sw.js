// sw.js — Service Worker for Site to App PWA wrapper
// Must be an external file; Chrome extensions block blob: SW registration.

const CACHE_NAME = 'site-to-app-v1';

self.addEventListener('install', function (e) {
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (e) {
  // Pass all requests through — we just need a SW registered for PWA installability.
  e.respondWith(
    fetch(e.request).catch(function () {
      return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
    })
  );
});

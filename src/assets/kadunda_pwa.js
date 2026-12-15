/* KDN PWA registration (external script — CSP forbids inline scripts).
   Registers the root service worker so the shell and images work offline
   and the phone can be added to a home screen. No-ops on file:// pages,
   in jsdom, and on browsers without service-worker support. */
(function () {
  try {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol === 'file:') return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache is best-effort */ });
    });
  } catch (e) { /* ignore */ }
})();

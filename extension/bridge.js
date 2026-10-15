// Runs only on the tabtango app's own pages. It lets the app talk to the extension:
// window.postMessage from the page, a runtime port to the service worker. Messages are only
// taken from this window, from this origin and with the app's source tag.

(function () {
  const FROM_APP = 'tabtango-app';
  const TO_APP = 'tabtango-ext';
  let port = null;

  function toApp(msg) {
    window.postMessage({ source: TO_APP, msg }, location.origin);
  }

  function connect() {
    try {
      port = chrome.runtime.connect({ name: 'tabtango-app' });
    } catch {
      port = null;
      return;
    }
    port.onMessage.addListener(toApp);
    port.onDisconnect.addListener(() => {
      port = null;
      // The service worker was restarted: connect again on the next message.
    });
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin) return;
    const data = e.data;
    if (!data || data.source !== FROM_APP || !data.msg || typeof data.msg.type !== 'string') return;
    if (!port) connect();
    try {
      port?.postMessage(data.msg);
    } catch {
      port = null;
    }
  });

  connect();
  document.documentElement.dataset.tabtangoExtension = chrome.runtime.getManifest().version;
  toApp({ type: 'present', version: chrome.runtime.getManifest().version });
})();

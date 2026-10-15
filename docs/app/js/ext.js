// Talks to the optional tabtango extension through its bridge content script. Without the
// extension, messages simply go nowhere and the app works on its own.

export class ExtensionClient {
  constructor(onMessage) {
    this.onMessage = onMessage;
    this.present = !!document.documentElement.dataset.tabtangoExtension;
    window.addEventListener('message', (e) => {
      if (e.source !== window || e.origin !== location.origin) return;
      const d = e.data;
      if (!d || d.source !== 'tabtango-ext' || !d.msg || typeof d.msg.type !== 'string') return;
      this.present = true;
      this.onMessage(d.msg);
    });
  }

  send(msg) {
    if (!this.present) return;
    window.postMessage({ source: 'tabtango-app', msg }, location.origin);
  }

  hello() {
    window.postMessage({ source: 'tabtango-app', msg: { type: 'hello' } }, location.origin);
  }
}

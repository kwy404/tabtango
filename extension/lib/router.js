// The extension's message hub, kept free of extension APIs so it can be tested on its own.
// The background service worker wires it to the real ones.
//
// Three kinds of sender talk to it:
//   app      the tabtango web app, through the bridge content script on the app's pages
//   popup    the toolbar popup, after the host clicked the button on the tab they share
//   stage    the overlay content script drawn on top of that shared tab
// Only a fixed set of message types is accepted from each, every field is checked, and the
// overlay never gets anything it could act on: it only draws. There is no remote control.

export const EXT_VERSION = '0.1.0';
export const MAX_SLOT = 4;

const COLOR = /^#[0-9a-fA-F]{6}$/;
const unit = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;
const slotOk = (s) => Number.isInteger(s) && s >= 1 && s <= MAX_SLOT;
const text = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const size = (n) => (Number.isInteger(n) && n > 0 && n <= 16384 ? n : 0);

/** A web page address the app may be told about, or null. */
export function pageUrl(u) {
  if (typeof u !== 'string' || u.length > 2048) return null;
  try {
    const url = new URL(u);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    url.username = '';
    url.password = '';
    return url.href;
  } catch {
    return null;
  }
}

/** Checks a message from the app. Returns a clean copy or null. */
export function checkAppMessage(m) {
  if (!m || typeof m !== 'object') return null;
  switch (m.type) {
    case 'hello':
    case 'clear':
    case 'stop-stage':
      return { type: m.type };
    case 'cursor':
      if (!slotOk(m.slot) || !unit(m.x) || !unit(m.y) || ![1, 2, 3].includes(m.kind) || !Number.isInteger(m.seq)) return null;
      return { type: 'cursor', slot: m.slot, seq: m.seq & 0xffff, x: m.x, y: m.y, kind: m.kind, laser: !!m.laser, pressed: !!m.pressed, fw: size(m.fw), fh: size(m.fh) };
    case 'people':
      if (!Array.isArray(m.people)) return null;
      return {
        type: 'people',
        people: m.people
          .filter((p) => p && slotOk(p.slot))
          .slice(0, MAX_SLOT)
          .map((p) => ({ slot: p.slot, name: text(p.name, 24) || 'Guest', color: COLOR.test(p.color) ? p.color : '#9fb8c8' })),
      };
    case 'flash':
      // "Point at this": a marker with a short label at a spot on the shared tab.
      if (!(Number.isInteger(m.slot) && m.slot >= 0 && m.slot <= MAX_SLOT) || !unit(m.x) || !unit(m.y)) return null;
      return { type: 'flash', slot: m.slot, x: m.x, y: m.y, text: text(m.text, 80), fw: size(m.fw), fh: size(m.fh) };
    case 'handle':
      return typeof m.handle === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(m.handle) ? { type: 'handle', handle: m.handle } : null;
    default:
      return null;
  }
}

/** Checks a message from the popup. */
export function checkPopupMessage(m) {
  if (!m || typeof m !== 'object') return null;
  switch (m.type) {
    case 'status':
    case 'stop-stage':
      return { type: m.type };
    case 'use-tab':
    case 'send-page':
      if (!Number.isInteger(m.tabId) || m.tabId < 0) return null;
      return { type: m.type, tabId: m.tabId, url: pageUrl(m.url), title: text(m.title, 120) };
    case 'auto-follow':
      return { type: 'auto-follow', on: !!m.on };
    default:
      return null;
  }
}

/** Checks a message from the overlay. */
export function checkStageMessage(m) {
  if (!m || typeof m !== 'object') return null;
  if (m.type === 'ready') return { type: 'ready' };
  if (m.type === 'location') {
    const url = pageUrl(m.url);
    return url ? { type: 'location', url, title: text(m.title, 120) } : null;
  }
  return null;
}

/**
 * deps:
 *   sendToTab(tabId, msg)   message the overlay in a tab (resolves, may reject)
 *   sendToApp(msg)          message every connected app page
 *   inject(tabId)           draw the overlay in a tab (resolves, rejects without access)
 *   ping(tabId)             resolves true when the overlay in that tab still answers
 *   canFollow()             resolves true when the optional site access was granted
 *   load() / save(state)    remember the stage across service worker restarts
 */
export function createRouter(deps) {
  const state = { stageTab: null, stageUrl: null, title: '', autoFollow: false, handle: null, appCount: 0, lost: false };
  let restored = Promise.resolve(deps.load?.()).then((saved) => {
    if (saved && typeof saved === 'object') {
      if (Number.isInteger(saved.stageTab)) state.stageTab = saved.stageTab;
      state.stageUrl = pageUrl(saved.stageUrl);
      state.autoFollow = !!saved.autoFollow;
      if (typeof saved.handle === 'string') state.handle = saved.handle;
    }
  });
  const persist = () => deps.save?.({ stageTab: state.stageTab, stageUrl: state.stageUrl, autoFollow: state.autoFollow, handle: state.handle });
  const status = () => ({ type: 'status', version: EXT_VERSION, stage: state.stageTab !== null, url: state.stageUrl, title: state.title, autoFollow: state.autoFollow, apps: state.appCount });
  const toStage = (msg) => (state.stageTab === null ? Promise.resolve(false) : Promise.resolve(deps.sendToTab(state.stageTab, msg)).then(() => true, () => false));

  async function setStage(tabId, url, title) {
    if (state.stageTab !== null && state.stageTab !== tabId) await toStage({ type: 'remove' });
    await deps.inject(tabId);
    state.stageTab = tabId;
    state.stageUrl = url;
    state.title = title || '';
    state.lost = false;
    persist();
    if (state.handle) await toStage({ type: 'handle', handle: state.handle });
    deps.sendToApp({ type: 'stage', on: true, url, title: state.title });
  }

  function clearStage(reason) {
    if (state.stageTab === null) return;
    state.stageTab = null;
    state.stageUrl = null;
    state.title = '';
    persist();
    deps.sendToApp({ type: 'stage', on: false, reason });
  }

  return {
    state,
    ready: () => restored,

    appConnected() {
      state.appCount++;
    },
    appDisconnected() {
      state.appCount = Math.max(0, state.appCount - 1);
      if (state.appCount === 0) toStage({ type: 'clear' });
    },

    /** From the app. Returns the reply to send back on the same port, or null. */
    async fromApp(raw) {
      await restored;
      const m = checkAppMessage(raw);
      if (!m) return null;
      if (m.type === 'hello') return status();
      if (m.type === 'stop-stage') {
        await toStage({ type: 'remove' });
        clearStage('stopped');
        return status();
      }
      if (m.type === 'handle') {
        state.handle = m.handle;
        persist();
        await toStage(m);
        return null;
      }
      await toStage(m); // cursor, people, flash, clear
      return null;
    },

    /** From the popup. Returns the reply. */
    async fromPopup(raw) {
      await restored;
      const m = checkPopupMessage(raw);
      if (!m) return { type: 'error', error: 'bad-message' };
      if (m.type === 'status') return status();
      if (m.type === 'stop-stage') {
        await toStage({ type: 'remove' });
        clearStage('stopped');
        return status();
      }
      if (m.type === 'use-tab') {
        try {
          await setStage(m.tabId, m.url, m.title);
        } catch {
          return { type: 'error', error: 'no-access' };
        }
        return status();
      }
      if (m.type === 'send-page') {
        if (!m.url) return { type: 'error', error: 'not-a-page' };
        deps.sendToApp({ type: 'page', url: m.url, title: m.title, auto: false });
        return { ...status(), sent: true };
      }
      if (m.type === 'auto-follow') {
        state.autoFollow = m.on && (await deps.canFollow());
        persist();
        return status();
      }
      return null;
    },

    /** From the overlay in tab tabId. */
    async fromStage(raw, tabId) {
      await restored;
      if (tabId !== state.stageTab) return null;
      const m = checkStageMessage(raw);
      if (!m) return null;
      if (m.type === 'ready') {
        if (state.handle) await toStage({ type: 'handle', handle: state.handle });
        return null;
      }
      const changed = m.url !== state.stageUrl;
      state.stageUrl = m.url;
      state.title = m.title;
      persist();
      if (changed) deps.sendToApp({ type: 'page', url: m.url, title: m.title, auto: true });
      return null;
    },

    /** A tab started loading a new document or finished loading. */
    async tabUpdated(tabId, change) {
      await restored;
      if (tabId !== state.stageTab) return;
      if (change.status === 'loading') {
        state.lost = true;
        return;
      }
      if (change.status !== 'complete' || !state.lost) return;
      state.lost = false;
      // An address change inside the same page (history.pushState) also reports loading and
      // complete, but the overlay is still there and reports the new address itself.
      if (await Promise.resolve(deps.ping?.(tabId)).catch(() => false)) return;
      if (state.autoFollow && (await deps.canFollow())) {
        try {
          await deps.inject(tabId);
          if (state.handle) await toStage({ type: 'handle', handle: state.handle });
          return; // the new overlay reports its address itself
        } catch {}
      }
      clearStage('navigated');
    },

    async tabRemoved(tabId) {
      await restored;
      if (tabId === state.stageTab) clearStage('closed');
    },
  };
}

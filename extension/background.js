// Service worker: connects the router (lib/router.js) to the extension APIs.
// It never reads pages, never clicks or types anywhere, and keeps no history. It only passes
// cursor positions from the app to the overlay, and page addresses from the overlay to the app.

import { createRouter } from './lib/router.js';

const OVERLAY_FILES = ['lib/cursor.js', 'lib/overlay-math.js', 'overlay.js'];
const apps = new Set();

const router = createRouter({
  sendToTab: (tabId, msg) => chrome.tabs.sendMessage(tabId, msg),
  sendToApp: (msg) => {
    for (const port of apps) {
      try {
        port.postMessage(msg);
      } catch {}
    }
  },
  ping: (tabId) => chrome.tabs.sendMessage(tabId, { type: 'ping' }).then((r) => r?.type === 'pong', () => false),
  inject: (tabId) => chrome.scripting.executeScript({ target: { tabId }, files: OVERLAY_FILES }),
  canFollow: () => chrome.permissions.contains({ origins: ['https://*/*', 'http://*/*'] }),
  load: async () => (await chrome.storage.session.get('stage')).stage,
  save: (stage) => chrome.storage.session.set({ stage }),
});

// The app's pages hold one port each, through the bridge content script.
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'tabtango-app' || !port.sender?.tab) return;
  apps.add(port);
  router.appConnected();
  updateBadge();
  port.onMessage.addListener(async (msg) => {
    const reply = await router.fromApp(msg);
    if (reply) {
      try {
        port.postMessage(reply);
      } catch {}
    }
  });
  port.onDisconnect.addListener(() => {
    apps.delete(port);
    router.appDisconnected();
    updateBadge();
  });
});

// One shot messages: the popup (no tab) and the overlay (from its tab).
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return false;
  const work = sender.tab ? router.fromStage(msg, sender.tab.id) : router.fromPopup(msg);
  work.then((r) => {
    reply(r ?? { type: 'ok' });
    updateBadge();
  });
  return true;
});

chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status) router.tabUpdated(tabId, change).then(updateBadge);
});
chrome.tabs.onRemoved.addListener((tabId) => router.tabRemoved(tabId).then(updateBadge));

async function updateBadge() {
  await router.ready();
  const on = router.state.stageTab !== null;
  chrome.action.setBadgeBackgroundColor({ color: '#4f7d7a' });
  chrome.action.setBadgeText({ text: on ? 'on' : '' });
  if (on) chrome.action.setBadgeText({ tabId: router.state.stageTab, text: 'on' }).catch(() => {});
}

updateBadge();

// Reachable from the service worker console and the browser test, which has no toolbar to click.
globalThis.tabtangoRouter = router;

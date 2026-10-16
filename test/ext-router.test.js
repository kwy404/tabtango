// The extension's message handling, with fake extension APIs.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { checkAppMessage, checkPopupMessage, checkStageMessage, createRouter, pageUrl } from '../extension/lib/router.js';

function setup({ access = true, follow = false, saved = null, alive = false } = {}) {
  const toTab = [];
  const toApp = [];
  const injected = [];
  let stored = saved;
  const router = createRouter({
    sendToTab: async (tabId, msg) => toTab.push({ tabId, msg }),
    sendToApp: (msg) => toApp.push(msg),
    inject: async (tabId) => {
      if (!access) throw new Error('Cannot access contents of the page');
      injected.push(tabId);
    },
    canFollow: async () => follow,
    ping: async () => alive,
    load: async () => stored,
    save: (s) => (stored = s),
  });
  return { router, toTab, toApp, injected, stored: () => stored };
}

const cursor = (over = {}) => ({ type: 'cursor', slot: 1, seq: 4, x: 0.5, y: 0.25, kind: 1, fw: 1280, fh: 720, ...over });

describe('message checks', () => {
  it('accepts well formed app messages and copies only known fields', () => {
    expect(checkAppMessage({ ...cursor(), evil: 'x', laser: 1 })).toEqual({ type: 'cursor', slot: 1, seq: 4, x: 0.5, y: 0.25, kind: 1, laser: true, pressed: false, fw: 1280, fh: 720 });
    expect(checkAppMessage({ type: 'people', people: [{ slot: 2, name: ' Bia\u0000 ', color: '#7fb2a8' }, { slot: 0, name: 'host' }, { slot: 3, name: 'x', color: 'red; background:url(x)' }] })).toEqual({
      type: 'people',
      people: [
        { slot: 2, name: 'Bia', color: '#7fb2a8' },
        { slot: 3, name: 'x', color: '#9fb8c8' },
      ],
    });
  });

  it('accepts a point at this flash, any seat, and trims its label', () => {
    expect(checkAppMessage({ type: 'flash', slot: 0, x: 0.2, y: 0.3, text: ' look\u0000 here ', fw: 1280, fh: 720 })).toEqual({ type: 'flash', slot: 0, x: 0.2, y: 0.3, text: 'look  here', fw: 1280, fh: 720 });
    expect(checkAppMessage({ type: 'flash', slot: 1, x: 3, y: 0.3 })).toBeNull();
  });

  it('rejects the host seat, out of range values and unknown types', () => {
    expect(checkAppMessage(cursor({ slot: 0 }))).toBeNull();
    expect(checkAppMessage(cursor({ x: 1.5 }))).toBeNull();
    expect(checkAppMessage(cursor({ y: Number.NaN }))).toBeNull();
    expect(checkAppMessage(cursor({ kind: 7 }))).toBeNull();
    expect(checkAppMessage({ type: 'click-element', selector: 'button' })).toBeNull();
    expect(checkAppMessage({ type: 'eval', code: '1' })).toBeNull();
    expect(checkAppMessage(null)).toBeNull();
    expect(checkAppMessage({ type: 'handle', handle: 'a b' })).toBeNull();
  });

  it('checks popup and overlay messages', () => {
    expect(checkPopupMessage({ type: 'use-tab', tabId: 3, url: 'https://example.com/', title: 'Ex' })).toEqual({ type: 'use-tab', tabId: 3, url: 'https://example.com/', title: 'Ex' });
    expect(checkPopupMessage({ type: 'use-tab', tabId: -1 })).toBeNull();
    expect(checkPopupMessage({ type: 'send-page', tabId: 1, url: 'about:blank' }).url).toBeNull();
    expect(checkStageMessage({ type: 'location', url: 'javascript:alert(1)' })).toBeNull();
    expect(checkStageMessage({ type: 'location', url: 'https://u:p@example.com/x' })).toEqual({ type: 'location', url: 'https://example.com/x', title: '' });
    expect(pageUrl('chrome-extension://abc/popup.html')).toBeNull();
  });
});

describe('router', () => {
  it('answers hello with its status', async () => {
    const { router } = setup();
    router.appConnected();
    expect(await router.fromApp({ type: 'hello' })).toMatchObject({ type: 'status', stage: false, apps: 1 });
  });

  it('draws on the chosen tab and forwards cursors only there', async () => {
    const { router, toTab, toApp, injected } = setup();
    expect(await router.fromApp(cursor())).toBeNull();
    expect(toTab).toHaveLength(0); // no stage yet
    const r = await router.fromPopup({ type: 'use-tab', tabId: 7, url: 'https://example.com/', title: 'Example' });
    expect(r).toMatchObject({ stage: true, url: 'https://example.com/' });
    expect(injected).toEqual([7]);
    expect(toApp).toContainEqual({ type: 'stage', on: true, url: 'https://example.com/', title: 'Example' });
    await router.fromApp(cursor());
    await router.fromApp({ type: 'people', people: [{ slot: 1, name: 'Bia', color: '#7fb2a8' }] });
    await router.fromApp({ type: 'flash', slot: 1, x: 0.5, y: 0.5, text: 'here' });
    expect(toTab.map((x) => [x.tabId, x.msg.type])).toEqual([
      [7, 'cursor'],
      [7, 'people'],
      [7, 'flash'],
    ]);
  });

  it('reports a tab it may not draw on', async () => {
    const { router, toApp } = setup({ access: false });
    expect(await router.fromPopup({ type: 'use-tab', tabId: 7, url: 'https://example.com/' })).toEqual({ type: 'error', error: 'no-access' });
    expect(toApp).toHaveLength(0);
  });

  it('moves the overlay when another tab is chosen', async () => {
    const { router, toTab } = setup();
    await router.fromPopup({ type: 'use-tab', tabId: 1, url: 'https://a.example/' });
    await router.fromPopup({ type: 'use-tab', tabId: 2, url: 'https://b.example/' });
    expect(toTab).toContainEqual({ tabId: 1, msg: { type: 'remove' } });
    expect(router.state.stageTab).toBe(2);
  });

  it('passes address changes from the stage tab only, once per change', async () => {
    const { router, toApp } = setup();
    await router.fromPopup({ type: 'use-tab', tabId: 5, url: 'https://example.com/' });
    toApp.length = 0;
    await router.fromStage({ type: 'location', url: 'https://example.com/', title: 'Home' }, 5);
    await router.fromStage({ type: 'location', url: 'https://example.com/docs', title: 'Docs' }, 5);
    await router.fromStage({ type: 'location', url: 'https://example.com/docs', title: 'Docs' }, 5);
    await router.fromStage({ type: 'location', url: 'https://evil.example/', title: 'x' }, 6);
    expect(toApp).toEqual([{ type: 'page', url: 'https://example.com/docs', title: 'Docs', auto: true }]);
  });

  it('sends a page on request from the popup, never a non page', async () => {
    const { router, toApp } = setup();
    expect(await router.fromPopup({ type: 'send-page', tabId: 1, url: 'https://example.com/a', title: 'A' })).toMatchObject({ sent: true });
    expect(await router.fromPopup({ type: 'send-page', tabId: 1, url: 'file:///x' })).toEqual({ type: 'error', error: 'not-a-page' });
    expect(toApp).toEqual([{ type: 'page', url: 'https://example.com/a', title: 'A', auto: false }]);
  });

  it('drops the stage after a full page load without the optional access', async () => {
    const { router, toApp, injected } = setup({ follow: false });
    await router.fromPopup({ type: 'use-tab', tabId: 5, url: 'https://example.com/' });
    await router.tabUpdated(5, { status: 'loading' });
    await router.tabUpdated(5, { status: 'complete' });
    expect(injected).toEqual([5]);
    expect(router.state.stageTab).toBeNull();
    expect(toApp.at(-1)).toEqual({ type: 'stage', on: false, reason: 'navigated' });
  });

  it('keeps the stage when the address changes inside the same page', async () => {
    const { router, toApp, injected } = setup({ follow: false, alive: true });
    await router.fromPopup({ type: 'use-tab', tabId: 5, url: 'https://example.com/' });
    await router.tabUpdated(5, { status: 'loading' });
    await router.tabUpdated(5, { status: 'complete' });
    expect(injected).toEqual([5]);
    expect(router.state.stageTab).toBe(5);
    expect(toApp.some((m) => m.type === 'stage' && m.on === false)).toBe(false);
  });

  it('draws again after a page load when follow me has site access', async () => {
    const { router, injected } = setup({ follow: true });
    await router.fromPopup({ type: 'use-tab', tabId: 5, url: 'https://example.com/' });
    expect(await router.fromPopup({ type: 'auto-follow', on: true })).toMatchObject({ autoFollow: true });
    await router.tabUpdated(9, { status: 'loading' }); // another tab: ignored
    await router.tabUpdated(5, { status: 'loading' });
    await router.tabUpdated(5, { status: 'complete' });
    expect(injected).toEqual([5, 5]);
    expect(router.state.stageTab).toBe(5);
  });

  it('will not turn follow me on without the access', async () => {
    const { router } = setup({ follow: false });
    expect(await router.fromPopup({ type: 'auto-follow', on: true })).toMatchObject({ autoFollow: false });
  });

  it('forgets a closed tab and clears the overlay when the last app page leaves', async () => {
    const { router, toTab, toApp } = setup();
    router.appConnected();
    await router.fromPopup({ type: 'use-tab', tabId: 5, url: 'https://example.com/' });
    router.appDisconnected();
    await new Promise((r) => setTimeout(r, 0));
    expect(toTab.at(-1)).toEqual({ tabId: 5, msg: { type: 'clear' } });
    await router.tabRemoved(5);
    expect(toApp.at(-1)).toEqual({ type: 'stage', on: false, reason: 'closed' });
  });

  it('survives a service worker restart', async () => {
    const first = setup();
    await first.router.fromPopup({ type: 'use-tab', tabId: 5, url: 'https://example.com/' });
    await first.router.fromApp({ type: 'handle', handle: 'abcdefgh1234' });
    const again = setup({ saved: first.stored() });
    await again.router.fromApp(cursor());
    expect(again.toTab).toEqual([{ tabId: 5, msg: expect.objectContaining({ type: 'cursor' }) }]);
    expect(again.router.state.handle).toBe('abcdefgh1234');
  });

  it('tells a new overlay the capture handle', async () => {
    const { router, toTab } = setup();
    await router.fromApp({ type: 'handle', handle: 'abcdefgh1234' });
    await router.fromPopup({ type: 'use-tab', tabId: 5, url: 'https://example.com/' });
    toTab.length = 0;
    await router.fromStage({ type: 'ready' }, 5);
    expect(toTab).toEqual([{ tabId: 5, msg: { type: 'handle', handle: 'abcdefgh1234' } }]);
  });
});

describe('bridge content script', () => {
  function runBridge() {
    const listeners = [];
    const posted = [];
    const toWorker = [];
    let onPortMessage = null;
    const win = {
      addEventListener: (type, fn) => type === 'message' && listeners.push(fn),
      postMessage: (data, origin) => posted.push({ data, origin }),
    };
    const chrome = {
      runtime: {
        connect: () => ({
          onMessage: { addListener: (fn) => (onPortMessage = fn) },
          onDisconnect: { addListener: () => {} },
          postMessage: (m) => toWorker.push(m),
        }),
        getManifest: () => ({ version: '0.1.0' }),
      },
    };
    const context = vm.createContext({ window: win, chrome, location: { origin: 'https://kwy404.github.io' }, document: { documentElement: { dataset: {} } } });
    vm.runInContext(readFileSync(new URL('../extension/bridge.js', import.meta.url), 'utf8'), context);
    const send = (e) => listeners.forEach((fn) => fn(e));
    return { win, posted, toWorker, send, fromWorker: (m) => onPortMessage(m) };
  }

  it('announces itself and passes app messages to the worker', () => {
    const b = runBridge();
    expect(b.posted[0]).toEqual({ data: { source: 'tabtango-ext', msg: { type: 'present', version: '0.1.0' } }, origin: 'https://kwy404.github.io' });
    b.send({ source: b.win, origin: 'https://kwy404.github.io', data: { source: 'tabtango-app', msg: { type: 'hello' } } });
    expect(b.toWorker).toEqual([{ type: 'hello' }]);
    b.fromWorker({ type: 'status' });
    expect(b.posted.at(-1).data).toEqual({ source: 'tabtango-ext', msg: { type: 'status' } });
  });

  it('ignores other windows, other origins and untagged messages', () => {
    const b = runBridge();
    b.send({ source: {}, origin: 'https://kwy404.github.io', data: { source: 'tabtango-app', msg: { type: 'hello' } } });
    b.send({ source: b.win, origin: 'https://evil.example', data: { source: 'tabtango-app', msg: { type: 'hello' } } });
    b.send({ source: b.win, origin: 'https://kwy404.github.io', data: { msg: { type: 'hello' } } });
    b.send({ source: b.win, origin: 'https://kwy404.github.io', data: { source: 'tabtango-app', msg: { type: 5 } } });
    expect(b.toWorker).toHaveLength(0);
  });
});

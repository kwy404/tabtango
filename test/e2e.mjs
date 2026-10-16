// End to end test in a real browser: two separate browser profiles (fresh --user-data-dir each),
// fake camera and microphone, the site served under /tabtango/ like on its host.
//   1. The host starts a room and shares a test tab (a page titled "tabtango test stage").
//   2. The guest types the six words; both screens show the same six confirmation words and the
//      host lets the guest in.
//   3. The guest receives video frames of the tab (getStats: frames decoded keep rising).
//   4. The guest's pointer moves and clicks over the stage; the host receives the cursor packets
//      and draws the guest's cursor at the same normalized spot, with a click ripple.
//   5. The host's pointer reaches the guest, chat goes both ways, the guest's voice reaches the
//      host, a page sent with "follow me" arrives, and leaving updates the room.
// Pairing runs through a local MQTT broker (test/local-broker.mjs). E2E_LIVE=1 uses the public ones.
//
// Usage: node test/e2e.mjs [path-to-browser]

import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as pw from 'playwright-core';
import { serve } from '../scripts/serve.mjs';
import { findBrowser } from './browser-path.mjs';
import { startBroker } from './local-broker.mjs';

const executablePath = findBrowser(process.argv[2]);
if (!executablePath) {
  console.error('e2e: no browser found (pass its path or set BROWSER)');
  process.exit(1);
}

const STAGE_TITLE = 'tabtango test stage';
const STAGE_PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>${STAGE_TITLE}</title>
<style>html,body{margin:0;height:100%;background:#2a4a6a;color:#e6ebf1;font:600 48px system-ui}canvas{position:fixed;inset:0;width:100%;height:100%}</style></head>
<body><canvas></canvas><script>
const c = document.querySelector('canvas'); const x = c.getContext('2d'); let f = 0;
function draw() { c.width = innerWidth; c.height = innerHeight; x.fillStyle = '#2a4a6a'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#86b5b0'; x.beginPath(); x.arc((f * 7) % c.width, c.height / 2, 60, 0, 7); x.fill();
  x.fillStyle = '#e6ebf1'; x.fillText('frame ' + f, 40, 80); f++; requestAnimationFrame(draw); }
draw();
</script></body></html>`;

const shots = process.env.E2E_SHOTS || '';
if (shots) mkdirSync(shots, { recursive: true });
const port = 8800 + Math.floor(Math.random() * 400);
const server = await serve(port, 'docs', {
  extra: {
    '/stage-test.html': (_, res) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(STAGE_PAGE);
    },
  },
});
const broker = process.env.E2E_LIVE ? null : await startBroker();
const base = `http://127.0.0.1:${port}/tabtango/app/`;

let step = 0;
const log = (msg) => console.log(`${String(++step).padStart(2, '0')} ${msg}`);
const errors = [];
const ok = (cond, msg) => {
  if (!cond) throw new Error(`check failed: ${msg}`);
};
const dirs = [];

async function person(name, extraArgs = [], { fakeUi = true, viewport = { width: 1280, height: 800 } } = {}) {
  const dir = mkdtempSync(join(tmpdir(), `tabtango-e2e-${name}-`));
  dirs.push(dir);
  const context = await pw.chromium.launchPersistentContext(dir, {
    executablePath,
    headless: true,
    viewport,
    locale: 'en-US',
    permissions: ['microphone', 'camera'],
    // Without the fake picker, the tab picker is skipped by the title switch below and picks the test tab.
    args: ['--use-fake-device-for-media-stream', ...(fakeUi ? ['--use-fake-ui-for-media-stream'] : []), '--autoplay-policy=no-user-gesture-required', ...extraArgs],
  });
  await context.addInitScript(
    ([brokerUrl, n]) => {
      if (!localStorage.getItem('tabtango:settings')) localStorage.setItem('tabtango:settings', JSON.stringify({ lang: 'en', name: n, brokers: brokerUrl ? [brokerUrl] : [] }));
    },
    [broker?.url || '', name],
  );
  const page = context.pages()[0] || (await context.newPage());
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`${name}: ${m.text()}`);
    if (process.env.E2E_VERBOSE) console.log(`[${name}] ${m.text()}`);
  });
  await page.goto(base);
  await page.waitForFunction(() => window.tabtango && document.documentElement.classList.contains('is-ready'));
  return { name, page, context };
}

const evalIn = (p, fn, arg) => p.page.evaluate(fn, arg);
const waitIn = (p, fn, arg, timeout = 30000) => p.page.waitForFunction(fn, arg, { timeout, polling: 200 });
const shot = async (p, file) => shots && p.page.screenshot({ path: join(shots, file) });

/** Client point on a stage layer for normalized frame coordinates (the same math as the app). */
function stagePoint(p, x, y) {
  return evalIn(
    p,
    ([nx, ny]) => {
      const layer = document.querySelector('#stage .layer');
      const video = document.querySelector('#stage video');
      const r = layer.getBoundingClientRect();
      const s = Math.min(r.width / video.videoWidth, r.height / video.videoHeight);
      const w = video.videoWidth * s;
      const h = video.videoHeight * s;
      return { x: r.left + (r.width - w) / 2 + nx * w, y: r.top + (r.height - h) / 2 + ny * h };
    },
    [x, y],
  );
}

let host;
let guest;
try {
  host = await person('Ana', [`--auto-select-tab-capture-source-by-title=${STAGE_TITLE}`], { fakeUi: false });
  // The guest uses a phone sized window: the guest view is made for phones.
  guest = await person('Bia', [], { viewport: { width: 390, height: 844 } });
  log(`two browser profiles ready, the guest on a phone sized screen (${broker ? 'local relay' : 'public relays'}), served under /tabtango/`);

  // 1. Host starts a room and shares the test tab.
  await host.page.click('#start');
  await waitIn(host, () => window.tabtango.S.screen === 'room');
  const stageTab = await host.context.newPage();
  await stageTab.goto(`http://127.0.0.1:${port}/stage-test.html`);
  await host.page.bringToFront();
  await host.page.click('#share');
  await waitIn(host, () => window.tabtango.S.stage.live && document.querySelector('#stage video').videoWidth > 0, null, 20000);
  const capture = await evalIn(host, () => {
    const tr = document.querySelector('#stage video').srcObject.getVideoTracks()[0];
    return { surface: tr.getSettings().displaySurface || '', label: tr.label };
  });
  log(`host shares a tab (surface: ${capture.surface || 'unknown'}, label: ${capture.label})`);

  // 2. Six words, confirmation words, let in.
  await host.page.click('#invite');
  await host.page.waitForSelector('.invite-words li', { timeout: 30000 });
  const words = (await host.page.getAttribute('.invite-words', 'data-words')).split(' ');
  ok(words.length === 6, 'six invite words');
  const visibleText = await host.page.locator('#invite-dialog').innerText();
  ok(!/https?:|#w=/.test(visibleText), 'the invite shows no link');
  ok(await host.page.locator('#invite-dialog .qr-card svg').count(), 'the invite shows a QR code');
  log(`invite shows six words and a QR code, no link: ${words.join(' ')}`);
  await shot(host, 'host-invite.png');

  for (let i = 0; i < 6; i++) await guest.page.fill(`#word-${i}`, words[i]);
  await guest.page.click('#join');
  await guest.page.waitForSelector('.joining .confirm-words li', { timeout: 60000 });
  const guestConfirm = await guest.page.getAttribute('.joining .confirm-words', 'data-words');
  await host.page.waitForSelector('.door-guest .confirm-words li', { timeout: 30000 });
  const hostConfirm = await host.page.getAttribute('.door-guest .confirm-words', 'data-words');
  ok(guestConfirm && guestConfirm.split(' ').length === 6, 'guest shows six confirmation words');
  ok(guestConfirm === hostConfirm, `confirmation words match (${guestConfirm} / ${hostConfirm})`);
  ok(guestConfirm !== words.join(' '), 'confirmation words differ from the invite words');
  log(`both screens show the same confirmation words: ${guestConfirm}`);
  await shot(guest, 'guest-confirm.png');
  await host.page.click('.door-guest .let-in');
  await waitIn(guest, () => window.tabtango.S.screen === 'room' && window.tabtango.S.admitted);
  await waitIn(host, () => window.tabtango.S.people.length === 2);
  log('host lets the guest in; the room has 2 people');

  // 3. Video frames reach the guest.
  await waitIn(guest, () => window.tabtango.S.stage.live && document.querySelector('#stage video').videoWidth > 0, null, 30000);
  const guestStats = () => evalIn(guest, () => window.tabtango.guest().link.stats());
  const statsA = await guestStats();
  let statsB = statsA;
  for (let i = 0; i < 20 && statsB.framesDecoded <= statsA.framesDecoded; i++) {
    await guest.page.waitForTimeout(500);
    statsB = await guestStats();
  }
  ok(statsA.framesDecoded > 0, `guest decoded frames (${statsA.framesDecoded})`);
  ok(statsB.framesDecoded > statsA.framesDecoded, `frames keep coming (${statsA.framesDecoded} then ${statsB.framesDecoded})`);
  ok(statsB.frameWidth > 0 && statsB.videoBytesIn > statsA.videoBytesIn, 'video bytes and frame size');
  log(`guest receives the tab: ${statsB.framesDecoded} frames decoded, ${statsB.frameWidth}x${statsB.frameHeight}, route ${statsB.route}`);
  // It is the test tab: its blue background, sampled from the guest's video.
  const pixel = await evalIn(guest, () => {
    const v = document.querySelector('#stage video');
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const x = c.getContext('2d');
    x.drawImage(v, 0, 0);
    return [...x.getImageData(Math.floor(c.width * 0.9), Math.floor(c.height * 0.9), 1, 1).data];
  });
  ok(Math.abs(pixel[0] - 0x2a) < 24 && Math.abs(pixel[1] - 0x4a) < 24 && Math.abs(pixel[2] - 0x6a) < 24, `the guest sees the test tab (pixel ${pixel.slice(0, 3).join(',')})`);
  log(`the stream shows the shared test tab (pixel ${pixel.slice(0, 3).join(',')})`);
  await shot(guest, 'guest-stage.png');

  // 4. Guest cursor to host: normalized position, drawn, click ripple.
  const target = { x: 0.3, y: 0.4 };
  const from = await stagePoint(guest, 0.1, 0.1);
  const to = await stagePoint(guest, target.x, target.y);
  await guest.page.mouse.move(from.x, from.y);
  await guest.page.mouse.move(to.x, to.y, { steps: 12 });
  await waitIn(
    host,
    ([tx, ty]) => {
      const c = window.tabtango.host().debug().cursors.find((s) => s.slot === 1);
      return c && c.visible && Math.abs(c.x - tx) < 0.01 && Math.abs(c.y - ty) < 0.01;
    },
    [target.x, target.y],
    15000,
  );
  const drawn = await evalIn(host, () => {
    const el = document.querySelector('#stage .cursor[data-slot="1"]');
    const layer = document.querySelector('#stage .layer').getBoundingClientRect();
    const video = document.querySelector('#stage video');
    const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(el.style.transform);
    const s = Math.min(layer.width / video.videoWidth, layer.height / video.videoHeight);
    const w = video.videoWidth * s;
    const h = video.videoHeight * s;
    return { hidden: el.classList.contains('is-hidden'), x: (Number(m[1]) - (layer.width - w) / 2) / w, y: (Number(m[2]) - (layer.height - h) / 2) / h, name: el.querySelector('.cursor-name').textContent, packets: window.tabtango.host().debug().stage.packets };
  });
  ok(!drawn.hidden && drawn.name === 'Bia', 'host draws the guest cursor with its name');
  ok(Math.abs(drawn.x - target.x) < 0.01 && Math.abs(drawn.y - target.y) < 0.01, `drawn at the same normalized spot (${drawn.x.toFixed(3)}, ${drawn.y.toFixed(3)})`);
  log(`guest cursor arrives at the host (${drawn.packets} packets) and is drawn at (${drawn.x.toFixed(3)}, ${drawn.y.toFixed(3)})`);
  await guest.page.mouse.click(to.x, to.y);
  await waitIn(host, () => window.tabtango.host().debug().stage.clicks > 0 && document.querySelectorAll('#stage .ripple[data-slot="1"]').length > 0, null, 10000);
  log('the guest click shows a ripple on the host');
  await shot(host, 'host-cursor.png');

  // Laser mode sets the laser flag.
  await guest.page.click('.stage-tools label:has(input[value="laser"])');
  const l1 = await stagePoint(guest, 0.5, 0.5);
  const l2 = await stagePoint(guest, 0.7, 0.6);
  await guest.page.mouse.move(l1.x, l1.y);
  await guest.page.mouse.move(l2.x, l2.y, { steps: 10 });
  await waitIn(host, () => document.querySelector('#stage .cursor[data-slot="1"]').classList.contains('is-laser'), null, 10000);
  log('laser mode reaches the host');

  // 5. Host pointer to guest.
  await host.page.mouse.move((await stagePoint(host, 0.2, 0.2)).x, (await stagePoint(host, 0.2, 0.2)).y);
  const hp = await stagePoint(host, 0.6, 0.7);
  await host.page.mouse.move(hp.x, hp.y, { steps: 8 });
  await waitIn(guest, () => {
    const el = document.querySelector('#stage .cursor[data-slot="0"]');
    return el && !el.classList.contains('is-hidden') && el.querySelector('.cursor-name').textContent === 'Ana';
  });
  log("the host's pointer reaches the guest");

  // Chat both ways. Text that looks like a template expression must stay text.
  await guest.page.click('.tab-btn:nth-child(2)');
  await guest.page.fill('#chat-input', 'hi { act.leave() }');
  await guest.page.press('#chat-input', 'Enter');
  await waitIn(host, () => [...document.querySelectorAll('.msg-text')].some((m) => m.textContent === 'hi { act.leave() }'));
  ok(await evalIn(guest, () => window.tabtango.S.screen === 'room'), 'chat text is never run');
  await host.page.click('.tab-btn:nth-child(2)');
  await host.page.fill('#chat-input', 'welcome Bia');
  await host.page.click('.chat-form button[type="submit"]');
  await waitIn(guest, () => [...document.querySelectorAll('.msg-text')].some((m) => m.textContent === 'welcome Bia'));
  log('chat goes both ways');

  // Replies and reactions.
  const biaMsg = await evalIn(host, () => window.tabtango.S.chat.find((m) => m.text === 'hi { act.leave() }').id);
  await host.page.click(`.msg[data-id="${biaMsg}"] .msg-act:first-child`);
  await host.page.fill('#chat-input', 'replying to you');
  await host.page.press('#chat-input', 'Enter');
  await waitIn(guest, (id) => window.tabtango.S.chat.some((m) => m.text === 'replying to you' && m.reply === id && m.replyName === 'Bia'), biaMsg);
  const anaMsg = await evalIn(guest, () => window.tabtango.S.chat.find((m) => m.text === 'replying to you').id);
  await guest.page.click(`.msg[data-id="${anaMsg}"] .react-btn`);
  await guest.page.click(`.msg[data-id="${anaMsg}"] .pick[data-key="heart"]`);
  await waitIn(host, (id) => document.querySelector(`.msg[data-id="${id}"] .reaction[data-key="heart"]`)?.textContent.trim() === '1', anaMsg);
  log('a reply keeps its target and a reaction reaches the other side');

  // Point at this: the guest marks a spot and every stage flashes it.
  await guest.page.fill('#chat-input', 'this button');
  await guest.page.click('#point');
  const spot = await stagePoint(guest, 0.62, 0.48);
  await guest.page.mouse.click(spot.x, spot.y);
  await waitIn(host, () => window.tabtango.S.chat.some((m) => m.text === 'this button' && m.spot && Math.abs(m.spot.x - 0.62) < 0.01));
  await waitIn(host, () => document.querySelectorAll('#stage .flash[data-slot="1"]').length > 0, null, 5000);
  ok(await evalIn(guest, () => document.querySelectorAll('#stage .flash').length > 0), 'the guest sees the flash too');
  log('point at this: the spot flashes on the host stage with the message');

  // Cameras: the fake camera shows up as a tile on the other side.
  await guest.page.click('#cam');
  await waitIn(host, () => window.tabtango.tiles.state().some((x) => x.slot === 1 && x.width > 0 && x.name === 'Bia'), null, 20000);
  await host.page.click('#cam');
  await waitIn(guest, () => window.tabtango.tiles.state().some((x) => x.slot === 0 && x.width > 0 && x.name === 'Ana'), null, 20000);
  log('camera tiles: each side sees the other camera');

  // Voice: the guest's fake microphone reaches the host.
  await guest.page.click('#mic');
  await waitIn(guest, () => window.tabtango.S.mic.on);
  const audioIn = () => evalIn(host, async () => (await [...window.tabtango.host().guests.values()][0].link.stats()).audioBytesIn);
  // The fake microphone takes a moment to start; give the bytes up to 15 seconds to flow.
  let a1 = await audioIn();
  let a2 = a1;
  for (let i = 0; i < 30 && !(a1 > 0 && a2 > a1); i++) {
    await host.page.waitForTimeout(500);
    a1 = a2;
    a2 = await audioIn();
  }
  ok(a1 > 0 && a2 > a1, `guest voice reaches the host (${a1} then ${a2} bytes)`);
  await waitIn(host, () => window.tabtango.S.people.some((p) => p.slot === 1 && !p.muted));
  const chain = await evalIn(guest, () => ({ mode: window.tabtango.mic().mode, worklet: !!window.tabtango.mic().chain, active: window.tabtango.S.noise.active }));
  ok(chain.mode === 'strong' && chain.worklet && chain.active === 'strong', `strong noise suppression is on by default (${JSON.stringify(chain)})`);
  await waitIn(guest, () => !!window.tabtango.mic().level, null, 10000);
  log('voice: the guest talks through the Strong noise suppression worklet and the host hears it');

  // The mic test in settings runs the same chain.
  await host.page.click('button[aria-label="Settings"]');
  await host.page.click('#mic-test');
  await waitIn(host, () => window.tabtango.S.noise.testing && window.tabtango.voice.test?.pipe.chain && window.tabtango.voice.test.pipe.level, null, 15000);
  await host.page.click('#mic-test');
  await host.page.click('#settings-dialog .modal-close');
  log('mic test: the host hears the processed microphone with a live meter');

  // Follow me.
  await host.page.click('.tab-btn:nth-child(3)');
  await host.page.fill('.page-form input', 'https://example.com/docs?x=1');
  await host.page.click('.page-form button');
  await waitIn(guest, () => window.tabtango.S.pages.some((p) => p.host === 'example.com'));
  const href = await evalIn(guest, () => window.tabtango.S.pages[0].href);
  ok(href === 'https://example.com/docs?x=1', 'follow me address');
  log('follow me: the guest gets the page to open in their own browser');

  await shot(host, 'host-room.png');
  await shot(guest, 'guest-room.png');

  // Leaving.
  await guest.page.click('.tab-btn:nth-child(1)');
  await guest.page.click('.panel .leave');
  await waitIn(host, () => window.tabtango.S.people.length === 1, null, 20000);
  log('the guest leaves and the host sees 1 person');

  const real = errors.filter((e) => !/favicon|ERR_INTERNET_DISCONNECTED|net::ERR/i.test(e));
  ok(real.length === 0, `no console errors:\n${real.join('\n')}`);
  log('no console errors');
  console.log('e2e: all checks passed');
} catch (err) {
  console.error(`e2e failed: ${err.message}`);
  if (errors.length) console.error(errors.join('\n'));
  if (shots) {
    await host?.page.screenshot({ path: join(shots, 'fail-host.png') }).catch(() => {});
    await guest?.page.screenshot({ path: join(shots, 'fail-guest.png') }).catch(() => {});
  }
  process.exitCode = 1;
} finally {
  await host?.context.close().catch(() => {});
  await guest?.context.close().catch(() => {});
  server.close();
  broker?.close();
  for (const d of dirs) rmSync(d, { recursive: true, force: true, maxRetries: 3 });
}

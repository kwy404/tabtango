import { describe, expect, it } from 'vitest';
import { fakeBroker } from './fake-broker.js';
import { DoorKnocker, RoomDoor } from '../src/pairing.js';
import { generateWords } from '../src/words.js';

const opts = (WebSocket, extra = {}) => ({ brokers: ['wss://a', 'wss://b'], WebSocket, iterations: 1000, knockEvery: 20, timeout: 200, ...extra });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 4000) => {
  const end = Date.now() + ms;
  while (!fn()) {
    if (Date.now() > end) throw new Error('timed out');
    await wait(10);
  }
};

describe('six word room door over relays', () => {
  it('gives each guest its own offer and takes each answer once', async () => {
    const WS = fakeBroker();
    const made = [];
    const door = new RoomDoor((guest) => (made.push(guest), { sdp: `offer for ${guest}` }), opts(WS));
    const words = await door.start();
    const answers = [];
    door.on('answer', (m) => answers.push(m));
    const a = new DoorKnocker(opts(WS));
    const b = new DoorKnocker(opts(WS));
    const got = {};
    a.on('offer', (m) => (got.a = m));
    b.on('offer', (m) => (got.b = m));
    await a.start(words);
    await b.start([...words]);
    await until(() => got.a && got.b);
    expect(got.a.sdp).toBe(`offer for ${a.id}`);
    expect(got.b.sdp).toBe(`offer for ${b.id}`);
    expect(new Set(made)).toEqual(new Set([a.id, b.id]));
    a.sendAnswer({ sdp: 'answer a' });
    b.sendAnswer({ sdp: 'answer b' });
    await until(() => answers.length === 2);
    await wait(150);
    expect(answers).toHaveLength(2);
    expect(answers.find((x) => x.guest === a.id).sdp).toBe('answer a');
    expect(made).toHaveLength(2); // repeated knocks reuse the same offer
    for (const s of [door, a, b]) s.stop();
  });

  it('turns a guest away when no seat is left', async () => {
    const WS = fakeBroker();
    let seats = 1;
    const door = new RoomDoor(() => ({ sdp: 'x' }), opts(WS, { seats: () => seats }));
    const words = await door.start();
    const first = new DoorKnocker(opts(WS));
    const second = new DoorKnocker(opts(WS));
    let full = false;
    let firstOffer = false;
    let secondOffer = false;
    first.on('offer', () => (firstOffer = true));
    second.on('offer', () => (secondOffer = true));
    second.on('full', () => (full = true));
    await first.start(words);
    await until(() => firstOffer);
    await second.start(words);
    await until(() => full);
    expect(secondOffer).toBe(false);
    seats = 0;
    for (const s of [door, first, second]) s.stop();
  });

  it('frees a held seat with release', async () => {
    const WS = fakeBroker();
    const door = new RoomDoor(() => ({ sdp: 'x' }), opts(WS, { seats: () => 1 }));
    const words = await door.start();
    const first = new DoorKnocker(opts(WS));
    let got = false;
    first.on('offer', () => (got = true));
    await first.start(words);
    await until(() => got);
    expect(door.pendingCount()).toBe(1);
    door.release(first.id);
    expect(door.pendingCount()).toBe(0);
    for (const s of [door, first]) s.stop();
  });

  it('gets nothing with other words and the door expires after its lifetime', async () => {
    const WS = fakeBroker();
    const door = new RoomDoor(() => ({ sdp: 'x' }), opts(WS, { lifetime: 300 }));
    let expired = false;
    door.on('expired', () => (expired = true));
    const words = await door.start();
    let other = generateWords();
    if (other.join() === words.join()) other = generateWords();
    const k = new DoorKnocker(opts(WS, { joinTimeout: 150 }));
    let timedOut = false;
    let got = false;
    k.on('timeout', () => (timedOut = true));
    k.on('offer', () => (got = true));
    await k.start(other);
    await until(() => timedOut && expired);
    expect(got).toBe(false);
    expect(door.stopped).toBe(true);
    k.stop();
  });

  it('does not accept an answer meant for another door or from a stranger', async () => {
    const WS = fakeBroker();
    const door = new RoomDoor(() => ({ sdp: 'x' }), opts(WS));
    const words = await door.start();
    const answers = [];
    door.on('answer', (m) => answers.push(m));
    const stranger = new DoorKnocker(opts(WS));
    await stranger.open(words);
    stranger.host = 'someone-else';
    await stranger.publish({ k: 'answer', to: door.id, sdp: 'sneaky' });
    await stranger.publish({ k: 'answer', to: 'not-the-door', sdp: 'sneaky' });
    await wait(150);
    expect(answers).toHaveLength(0);
    for (const s of [door, stranger]) s.stop();
  });

  it('makes no offer for a relay user who does not know the words, while a friend with them gets one', async () => {
    const WS = fakeBroker();
    const made = [];
    const door = new RoomDoor((guest) => (made.push(guest), { sdp: 'offer' }), opts(WS));
    const words = await door.start();
    const stranger = new DoorKnocker(opts(WS));
    let strangerGot = false;
    stranger.on('offer', () => (strangerGot = true));
    await stranger.start(generateWords());
    await wait(200);
    expect(made).toEqual([]);
    expect(strangerGot).toBe(false);
    const friend = new DoorKnocker(opts(WS));
    let offer = null;
    friend.on('offer', (m) => (offer = m));
    await friend.start(words);
    await until(() => offer);
    expect(made).toEqual([friend.id]);
    for (const s of [door, stranger, friend]) s.stop();
  });
});

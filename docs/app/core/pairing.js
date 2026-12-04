// Copied from src/ by scripts/sync-core.mjs. Edit the file in src/ instead.
// The six word handshake for a room. Both sides derive a topic and a key from the words, meet on
// several public MQTT brokers at once and swap the WebRTC offer and answer, sealed with that key.
//   host:  shows the words, and for every guest that knocks (up to the free seats) makes a fresh
//          offer for that guest only, then takes that guest's answer
//   guest: knocks with "join" until its offer arrives, then sends its answer a few times
// The words stay open for 10 minutes or until the host closes the door. They are the whole
// ticket: a guest whose answer arrives sealed with the key from the words is in the room as soon
// as its connection opens, with nothing else to confirm.
// The brokers are not ours and only ever see a random topic and ciphertext.

import { Emitter } from './emitter.js?v=ab6bcb87d9';
import { randomId } from './bytes.js?v=ab6bcb87d9';
import { generateWords } from './words.js?v=ab6bcb87d9';
import { RelayHub } from './relay.js?v=ab6bcb87d9';
import { ReplayGuard, RENDEZVOUS_ITERATIONS, deriveRendezvous, openMessage, sealMessage } from './rendezvous.js?v=ab6bcb87d9';

export const CODE_LIFETIME_MS = 10 * 60 * 1000;
export const KNOCK_EVERY_MS = 1500;
export const JOIN_TIMEOUT_MS = 45000;
const ANSWER_REPEATS = 12;

class Side extends Emitter {
  constructor({ brokers, WebSocket, iterations = RENDEZVOUS_ITERATIONS, knockEvery = KNOCK_EVERY_MS, timeout = 9000 } = {}) {
    super();
    this.id = randomId(9);
    this.guard = new ReplayGuard();
    this.hubOptions = { ...(brokers?.length ? { brokers } : {}), WebSocket, timeout };
    this.iterations = iterations;
    this.knockEvery = knockEvery;
    this.hub = null;
    this.timers = [];
    this.stopped = false;
  }

  async open(words) {
    this.words = words;
    this.rv = await deriveRendezvous(words, this.iterations);
    if (this.stopped) throw new Error('stopped');
    this.hub = new RelayHub(this.rv.topic, this.hubOptions);
    this.hub.on('status', (s) => this.emit('status', s));
    this.hub.on('message', ({ payload }) => this.receive(payload));
    await this.hub.start();
    if (this.stopped) throw new Error('stopped');
    this.emit('status', this.hub.status());
  }

  async receive(payload) {
    let msg;
    try {
      msg = await openMessage(this.rv, payload);
    } catch {
      return; // other words, or noise: nothing a stranger sends can be read as ours
    }
    if (this.stopped || msg.f === this.id || !this.guard.accept(msg)) return;
    this.handle(msg);
  }

  async publish(body) {
    if (this.stopped || !this.hub) return 0;
    return this.hub.publish(await sealMessage(this.rv, { ...body, f: this.id }));
  }

  every(ms, fn) {
    const t = setInterval(fn, ms);
    this.timers.push(() => clearInterval(t));
    fn();
  }

  after(ms, fn) {
    const t = setTimeout(fn, ms);
    this.timers.push(() => clearTimeout(t));
  }

  /** Leaves every broker and stops all timers. */
  stop() {
    this.stopped = true;
    for (const off of this.timers) off();
    this.timers = [];
    this.hub?.close();
  }
}

/**
 * The host's open door. makeOffer(guestId) resolves with the offer fields for that one guest;
 * it is called once per guest, and a guest that knocks again gets the same offer back.
 * seats() returns how many guests can still come in.
 */
export class RoomDoor extends Side {
  constructor(makeOffer, options = {}) {
    super(options);
    this.makeOffer = makeOffer;
    this.seats = options.seats ?? (() => 4);
    this.lifetime = options.lifetime ?? CODE_LIFETIME_MS;
    this.offers = new Map(); // guest id -> Promise of offer fields
    this.answered = new Set();
  }

  async start(words = generateWords()) {
    this.expires = Date.now() + this.lifetime;
    this.after(this.lifetime, () => {
      this.stop();
      this.emit('expired');
    });
    await this.open(words);
    return words;
  }

  async handle(msg) {
    if (msg.k === 'join') {
      const guest = msg.f;
      if (this.answered.has(guest)) return;
      if (!this.offers.has(guest)) {
        if (this.seats() - this.pendingCount() <= 0) {
          await this.publish({ k: 'full', to: guest });
          return;
        }
        this.offers.set(guest, Promise.resolve().then(() => this.makeOffer(guest)));
      }
      let offer;
      try {
        offer = await this.offers.get(guest);
      } catch {
        this.offers.delete(guest);
        return;
      }
      await this.publish({ k: 'offer', to: guest, ...offer });
    } else if (msg.k === 'answer' && msg.to === this.id && this.offers.has(msg.f) && !this.answered.has(msg.f)) {
      this.answered.add(msg.f);
      this.emit('answer', { ...msg, guest: msg.f });
    }
  }

  /** Guests that got an offer but have not answered yet: their seat is held. */
  pendingCount() {
    let n = 0;
    for (const g of this.offers.keys()) if (!this.answered.has(g)) n++;
    return n;
  }

  /** Frees the seat of a guest whose connection never opened or who left. */
  release(guest) {
    this.offers.delete(guest);
    this.answered.delete(guest);
  }
}

/** The guest side: typed the words or scanned the QR code. */
export class DoorKnocker extends Side {
  constructor(options = {}) {
    super(options);
    this.joinTimeout = options.joinTimeout ?? JOIN_TIMEOUT_MS;
    this.host = null;
  }

  async start(words) {
    await this.open(words);
    this.after(this.joinTimeout, () => {
      if (!this.host) this.emit('timeout');
    });
    this.every(this.knockEvery, () => !this.host && this.publish({ k: 'join' }));
  }

  handle(msg) {
    if (msg.to !== this.id || this.host) return;
    if (msg.k === 'full') {
      this.emit('full');
      return;
    }
    if (msg.k !== 'offer') return;
    this.host = msg.f;
    this.emit('offer', msg);
  }

  /** Sends the answer a few times, since the relays deliver at most once and may drop it. */
  sendAnswer(answer) {
    let n = 0;
    this.every(this.knockEvery, () => n++ < ANSWER_REPEATS && this.publish({ k: 'answer', to: this.host, ...answer }));
  }
}

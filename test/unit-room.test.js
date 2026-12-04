import { describe, expect, it } from 'vitest';
import * as room from '../src/room.js';
import { CHAT_MAX, FROM_GUEST, GUEST_SEATS, MAX_PEOPLE, REACTIONS, Roster, applyReaction, cleanChat, cleanName, message, parseMessage } from '../src/room.js';
import { safeFollowUrl, samePage } from '../src/follow.js';

describe('roster', () => {
  it('holds up to 5 people, the host in seat 0', () => {
    expect(MAX_PEOPLE).toBe(5);
    expect(GUEST_SEATS).toBe(4);
    const r = new Roster({ id: 'h', name: 'Ana' });
    expect(r.bySlot(0).name).toBe('Ana');
    for (const id of ['a', 'b', 'c', 'd']) expect(r.seat(id, id.toUpperCase())).not.toBeNull();
    expect(r.seatsLeft()).toBe(0);
    expect(r.seat('e', 'E')).toBeNull();
    expect([...r.people.values()].map((p) => p.slot)).toEqual([0, 1, 2, 3, 4]);
  });

  it('reuses the lowest free seat and gives the same seat to a repeated id', () => {
    const r = new Roster({ id: 'h', name: 'Ana' });
    r.seat('a', 'A');
    r.seat('b', 'B');
    r.remove('a');
    expect(r.seat('c', 'C').slot).toBe(1);
    expect(r.seat('c', 'Other').slot).toBe(1);
  });

  it('puts a guest in the room the moment it is seated, with nothing to admit, and never removes the host', () => {
    const r = new Roster({ id: 'h', name: 'Ana' });
    r.seat('a', 'Bia');
    expect(r.publicList()).toEqual([
      { slot: 0, name: 'Ana', host: true, muted: true, cam: false, driver: false },
      { slot: 1, name: 'Bia', host: false, muted: true, cam: false, driver: false },
    ]);
    expect(r.guests().map((p) => p.name)).toEqual(['Bia']);
    expect(r.admit).toBeUndefined();
    expect(r.remove('h')).toBeNull();
  });

  it('seats three guests in a row with no prompt in between, all listed for everyone', () => {
    const r = new Roster({ id: 'h', name: 'Ana' });
    for (const [id, name] of [['b', 'Bia'], ['c', 'Caio'], ['d', 'Dani']]) r.seat(id, name);
    expect(r.publicList().map((p) => p.name)).toEqual(['Ana', 'Bia', 'Caio', 'Dani']);
    expect(r.guests()).toHaveLength(3);
    expect(r.seatsLeft()).toBe(1);
  });

  it('names one driver, and forgets them when they leave', () => {
    const r = new Roster({ id: 'h', name: 'Ana' });
    r.seat('a', 'Bia');
    expect(r.setDriver(1)).toBe(1);
    expect(r.publicList().filter((p) => p.driver).map((p) => p.name)).toEqual(['Bia']);
    expect(r.setDriver(3)).toBeNull();
    r.setDriver(1);
    r.remove('a');
    expect(r.driver).toBeNull();
    expect(parseMessage(message('people', { people: [{ slot: 1, name: 'Bia', driver: 'yes' }] })).people[0].driver).toBe(true);
  });

  it('cleans names and chat', () => {
    expect(cleanName('  Bia\u0000\n  Souza  ')).toBe('Bia Souza');
    expect(cleanName('', 'Guest')).toBe('Guest');
    expect(cleanName('x'.repeat(80))).toHaveLength(24);
    expect(cleanChat('one\r\n\n\n\ntwo\u0007')).toBe('one\n\ntwo');
    expect(cleanChat('y'.repeat(900))).toHaveLength(CHAT_MAX);
  });
});

describe('control messages', () => {
  it('round trips the message types', () => {
    expect(parseMessage(message('hello', { name: ' Caio ' }))).toEqual({ t: 'hello', name: 'Caio' });
    expect(parseMessage(message('chat', { text: 'hi', id: 'm1', slot: 2, at: 5 }))).toEqual({ t: 'chat', text: 'hi', id: 'm1', slot: 2, at: 5 });
    expect(parseMessage(message('stage', { live: true, audio: false, w: 1280, h: 720 }))).toEqual({ t: 'stage', live: true, audio: false, w: 1280, h: 720 });
    expect(parseMessage(message('welcome', { slot: 3, room: 'r' }))).toEqual({ t: 'welcome', slot: 3, room: 'r' });
  });

  it('rejects junk, unknown types and inherited names', () => {
    expect(parseMessage('not json')).toBeNull();
    expect(parseMessage(message('nope'))).toBeNull();
    expect(parseMessage(message('constructor'))).toBeNull();
    expect(parseMessage(message('toString'))).toBeNull();
    expect(parseMessage(message('chat', { text: '   ' }))).toBeNull();
    expect(parseMessage(message('welcome', { slot: 9 }))).toBeNull();
    expect(parseMessage('x'.repeat(9000))).toBeNull();
    expect(parseMessage(42)).toBeNull();
  });

  it('checks the media map mids and seats', () => {
    const m = parseMessage(message('media', { map: { tab: '0', tabAudio: '1', voice: '2', voices: { 3: 2, 'bad mid!': 1, 4: 99 }, cam: '6', cams: { 7: 3, 8: -1 } } }));
    expect(m.map).toEqual({ tab: '0', tabAudio: '1', voice: '2', voices: { 3: 2 }, cam: '6', cams: { 7: 3 } });
  });

  it('checks the people list', () => {
    const m = parseMessage(message('people', { people: [{ slot: 0, name: 'Ana', host: true }, { slot: 7, name: 'x' }, null] }));
    expect(m.people).toEqual([{ slot: 0, name: 'Ana', host: true, muted: false, cam: false, driver: false }]);
  });

  it('limits what guests may send', () => {
    expect(FROM_GUEST.has('chat')).toBe(true);
    expect(FROM_GUEST.has('people')).toBe(false);
    expect(FROM_GUEST.has('follow')).toBe(false);
    // No waiting room: there is no list of messages for guests who are not in yet, and no
    // message that lets a guest in.
    expect(room.BEFORE_ADMIT).toBeUndefined();
    expect(parseMessage(message('admitted'))).toBeNull();
  });
});

describe('chat replies, reactions and points', () => {
  it('keeps a reply target and a spot on the shared tab', () => {
    expect(parseMessage(message('chat', { text: 'look', id: 'm2', reply: 'm1', spot: { x: 0.25, y: 0.75 } }))).toEqual({ t: 'chat', text: 'look', id: 'm2', reply: 'm1', spot: { x: 0.25, y: 0.75 } });
    const bad = parseMessage(message('chat', { text: 'x', reply: 'not ok!', spot: { x: 2, y: 0.5 } }));
    expect(bad.reply).toBeUndefined();
    expect(bad.spot).toBeUndefined();
  });

  it('checks reactions and flashes', () => {
    expect(parseMessage(message('react', { id: 'm1', key: 'heart', on: true }))).toEqual({ t: 'react', id: 'm1', key: 'heart', on: true });
    expect(parseMessage(message('react', { id: 'm1', key: 'skull', on: true }))).toBeNull();
    expect(parseMessage(message('flash', { x: 0.5, y: 0.5, slot: 2, text: 'here' }))).toEqual({ t: 'flash', x: 0.5, y: 0.5, slot: 2, text: 'here' });
    expect(parseMessage(message('flash', { x: -1, y: 0.5 }))).toBeNull();
  });

  it('adds and removes one reaction per person', () => {
    let r = applyReaction({}, 'heart', 1, true);
    r = applyReaction(r, 'heart', 2, true);
    r = applyReaction(r, 'heart', 1, true);
    expect(r).toEqual({ heart: [1, 2] });
    r = applyReaction(r, 'heart', 1, false);
    r = applyReaction(r, 'heart', 2, false);
    expect(r).toEqual({});
    expect(applyReaction({ up: [0] }, 'nope', 1, true)).toEqual({ up: [0] });
    expect(REACTIONS).toHaveLength(6);
  });

  it('lets guests react and turn their camera on', () => {
    expect(FROM_GUEST.has('react')).toBe(true);
    expect(FROM_GUEST.has('cam')).toBe(true);
    expect(FROM_GUEST.has('flash')).toBe(false);
  });
});

describe('follow me addresses', () => {
  it('passes ordinary web pages and removes user names and passwords', () => {
    expect(safeFollowUrl('https://example.com/a?b=1#c')).toEqual({ href: 'https://example.com/a?b=1#c', host: 'example.com', path: '/a?b=1' });
    expect(safeFollowUrl('https://ana:secret@example.com/').href).toBe('https://example.com/');
    expect(safeFollowUrl('http://localhost:8080/').host).toBe('localhost:8080');
  });

  it('can drop the query string and fragment', () => {
    expect(safeFollowUrl('https://example.com/p?token=abc#x', { dropQuery: true }).href).toBe('https://example.com/p');
  });

  it('refuses anything that is not a web page', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,hi', 'file:///etc/passwd', 'about:blank', 'ftp://example.com', 'not a url', '', null, `https://example.com/${'a'.repeat(3000)}`]) {
      expect(safeFollowUrl(bad)).toBeNull();
    }
  });

  it('compares pages without the fragment', () => {
    expect(samePage('https://a.com/x#1', 'https://a.com/x#2')).toBe(true);
    expect(samePage('https://a.com/x', 'https://a.com/y')).toBe(false);
    expect(samePage('bad', 'https://a.com/')).toBe(false);
  });
});

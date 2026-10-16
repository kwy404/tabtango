import { describe, expect, it } from 'vitest';
import { STUN_SERVERS, buildIceServers, candidateTypes, checkStun, diagnose, parseTurn, probeStun } from '../src/ice.js';
import { cameraMid, sdpFingerprint, sdpSections, voiceMid } from '../src/link.js';

const OFFER = [
  'v=0',
  'a=fingerprint:sha-256 AB:CD:EF',
  'm=video 9 UDP/TLS/RTP/SAVPF 96',
  'a=mid:0',
  'a=sendonly',
  'm=audio 9 UDP/TLS/RTP/SAVPF 111',
  'a=mid:1',
  'a=sendonly',
  'm=audio 9 UDP/TLS/RTP/SAVPF 111',
  'a=mid:2',
  'a=sendrecv',
  'a=candidate:1 1 udp 2122260223 192.168.0.2 5000 typ host',
  'a=candidate:2 1 udp 1686052607 203.0.113.9 5000 typ srflx raddr 0.0.0.0 rport 0',
  'm=video 9 UDP/TLS/RTP/SAVPF 96',
  'a=mid:6',
  'a=sendrecv',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
  'a=mid:10',
].join('\r\n');

describe('ICE servers', () => {
  it('lists the STUN servers in the agreed order, each on its own', () => {
    expect(STUN_SERVERS).toEqual(['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302']);
    expect(buildIceServers()).toEqual(STUN_SERVERS.map((urls) => ({ urls })));
  });

  it('adds a checked TURN server last', () => {
    const turn = parseTurn({ urls: 'turn:turn.example.com:3478?transport=udp, turns:turn.example.com:5349', username: 'u', credential: 'p' });
    const list = buildIceServers(turn);
    expect(list.at(-1)).toEqual({ urls: ['turn:turn.example.com:3478?transport=udp', 'turns:turn.example.com:5349'], username: 'u', credential: 'p' });
  });

  it('explains a bad TURN entry', () => {
    expect(() => parseTurn({ urls: '' })).toThrow(expect.objectContaining({ reason: 'empty' }));
    expect(() => parseTurn({ urls: 'http://x' })).toThrow(expect.objectContaining({ reason: 'format' }));
    expect(() => parseTurn({ urls: 'turn:x.example:3478' })).toThrow(expect.objectContaining({ reason: 'auth' }));
  });

  it('counts candidate types and explains failures', () => {
    expect(candidateTypes(OFFER)).toEqual({ host: 1, srflx: 1, relay: 0, prflx: 0 });
    expect(diagnose({ localSdp: OFFER, remoteSdp: OFFER, online: false })).toBe('offline');
    expect(diagnose({ localSdp: 'a=candidate:1 1 udp 1 10.0.0.1 1 typ host', remoteSdp: OFFER })).toBe('no-stun');
    expect(diagnose({ localSdp: OFFER, remoteSdp: 'a=candidate:1 1 udp 1 10.0.0.1 1 typ host' })).toBe('peer-no-stun');
    expect(diagnose({ localSdp: OFFER, remoteSdp: OFFER })).toBe('strict-nat');
  });

  it('probes STUN servers at runtime and reports which answered', async () => {
    class FakePC {
      constructor({ iceServers }) {
        this.url = iceServers[0].urls;
      }
      createDataChannel() {}
      async createOffer() {
        return {};
      }
      async setLocalDescription() {
        setTimeout(() => {
          if (this.url.includes('stun.cloudflare.com')) this.onicecandidate({ candidate: { candidate: 'candidate:1 1 udp 1 203.0.113.1 1 typ srflx' } });
          else this.onicecandidate({ candidate: null });
        }, 1);
      }
      close() {}
    }
    expect(await probeStun('stun:stun.cloudflare.com:3478', { RTCPeerConnection: FakePC })).toBe(true);
    const r = await checkStun({ RTCPeerConnection: FakePC, timeout: 100 });
    expect(r).toEqual({ ok: true, answered: ['stun:stun.cloudflare.com:3478'] });
  });

  it('gives up on a silent STUN server after the timeout', async () => {
    class Silent {
      createDataChannel() {}
      async createOffer() {
        return {};
      }
      async setLocalDescription() {}
      close() {}
    }
    expect(await probeStun('stun:x', { RTCPeerConnection: Silent, timeout: 30 })).toBe(false);
  });
});

describe('SDP helpers', () => {
  it('reads the DTLS fingerprint', () => {
    expect(sdpFingerprint(OFFER)).toBe('sha-256 abcdef');
    expect(sdpFingerprint('v=0')).toBeNull();
  });

  it('lists media sections and finds the two way voice slot', () => {
    expect(sdpSections(OFFER)).toEqual([
      { kind: 'video', mid: '0', direction: 'sendonly' },
      { kind: 'audio', mid: '1', direction: 'sendonly' },
      { kind: 'audio', mid: '2', direction: 'sendrecv' },
      { kind: 'video', mid: '6', direction: 'sendrecv' },
      { kind: 'application', mid: '10', direction: 'sendrecv' },
    ]);
    expect(voiceMid(OFFER)).toBe('2');
    expect(cameraMid(OFFER)).toBe('6');
    expect(voiceMid('v=0')).toBeNull();
  });
});

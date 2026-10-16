// Copied from src/ by scripts/sync-core.mjs. Edit the file in src/ instead.
// One WebRTC connection between the host and one guest.
//
// Every media slot is set up in the first offer, so nothing is ever renegotiated: tracks come
// and go with replaceTrack. The host offers, in this order:
//   tab        video, host to guest: the shared tab
//   tabAudio   audio, host to guest: the sound of the shared tab
//   voice      audio, both ways: the host's microphone out, this guest's microphone in
//   relay 1-3  audio, host to guest: the other guests' microphones, passed on by the host
//   camera     video, both ways: the host's camera out, this guest's camera in
//   cam 1-3    video, host to guest: the other guests' cameras, passed on by the host
// plus two data channels agreed in advance: "ctl" (reliable, ordered JSON) and "cur"
// (unordered, no retransmits, binary cursor packets).
//
// The first offer and answer wait for ICE gathering to finish (no trickle), so each fits in one
// sealed relay message.

export const RELAY_SLOTS = 3;
const DC_CTL = 0;
const DC_CUR = 1;

/** The DTLS certificate fingerprint ("sha-256 hex") from an SDP blob, or null. */
export function sdpFingerprint(sdp) {
  const m = /a=fingerprint:(\S+) ([0-9A-Fa-f:]+)/.exec(sdp || '');
  if (!m) return null;
  return `${m[1].toLowerCase()} ${m[2].replace(/:/g, '').toLowerCase()}`;
}

/** The media sections of an SDP blob: [{ kind, mid, direction }]. */
export function sdpSections(sdp) {
  const out = [];
  let cur = null;
  for (const line of String(sdp || '').split(/\r?\n/)) {
    const m = /^m=(\w+) /.exec(line);
    if (m) {
      cur = { kind: m[1], mid: null, direction: 'sendrecv' };
      out.push(cur);
      continue;
    }
    if (!cur) continue;
    const mid = /^a=mid:(\S+)/.exec(line);
    if (mid) cur.mid = mid[1];
    const dir = /^a=(sendrecv|sendonly|recvonly|inactive)$/.exec(line);
    if (dir) cur.direction = dir[1];
  }
  return out;
}

/** The mid of the two way section of a kind in an offer: 'audio' is the voice, 'video' the camera. */
export function twoWayMid(offerSdp, kind) {
  return sdpSections(offerSdp).find((s) => s.kind === kind && s.direction === 'sendrecv')?.mid ?? null;
}

export const voiceMid = (offerSdp) => twoWayMid(offerSdp, 'audio');
export const cameraMid = (offerSdp) => twoWayMid(offerSdp, 'video');

export class PeerLink {
  constructor({ role, iceServers = [], gatherTimeout = 6000, RTCPeerConnection: PC = globalThis.RTCPeerConnection } = {}) {
    this.role = role;
    this.pc = new PC({ iceServers, bundlePolicy: 'max-bundle' });
    this.gatherTimeout = gatherTimeout;
    this.open = false;
    this.closed = false;
    this.handlers = {};
    this.ctl = this.pc.createDataChannel('ctl', { negotiated: true, id: DC_CTL });
    this.cur = this.pc.createDataChannel('cur', { negotiated: true, id: DC_CUR, ordered: false, maxRetransmits: 0 });
    this.cur.binaryType = 'arraybuffer';

    if (role === 'host') {
      this.tx = {
        tab: this.pc.addTransceiver('video', { direction: 'sendonly' }),
        tabAudio: this.pc.addTransceiver('audio', { direction: 'sendonly' }),
        voice: this.pc.addTransceiver('audio', { direction: 'sendrecv' }),
        relays: Array.from({ length: RELAY_SLOTS }, () => this.pc.addTransceiver('audio', { direction: 'sendonly' })),
        camera: this.pc.addTransceiver('video', { direction: 'sendrecv' }),
        camRelays: Array.from({ length: RELAY_SLOTS }, () => this.pc.addTransceiver('video', { direction: 'sendonly' })),
      };
      this.relaySlots = Array(RELAY_SLOTS).fill(null);
      this.camSlots = Array(RELAY_SLOTS).fill(null);
    }

    // The channel can open a moment before setRemoteDescription resolves on this side, so
    // 'open' waits for both: the fingerprints are needed by then.
    this.ctlOpen = false;
    this.remoteSet = false;
    this.ctl.onopen = () => {
      this.ctlOpen = true;
      this.maybeOpen();
    };
    this.ctl.onclose = () => this.end('closed');
    this.ctl.onmessage = (e) => this.fire('message', e.data);
    this.cur.onmessage = (e) => this.fire('cursor', e.data);
    this.pc.onconnectionstatechange = () => {
      const s = this.pc.connectionState;
      this.fire('state', s);
      if (s === 'failed') this.end('failed');
      else if (s === 'disconnected') {
        clearTimeout(this.lostTimer);
        this.lostTimer = setTimeout(() => this.pc.connectionState !== 'connected' && this.end('failed'), 12000);
      } else if (s === 'connected') clearTimeout(this.lostTimer);
    };
    this.pc.ontrack = (e) => this.fire('track', { track: e.track, mid: e.transceiver?.mid ?? null, stream: e.streams[0] || null });
  }

  maybeOpen() {
    if (this.open || this.closed || !this.ctlOpen || !this.remoteSet) return;
    this.open = true;
    clearTimeout(this.openTimer);
    this.fire('open');
  }

  on(type, fn) {
    this.handlers[type] = fn;
    return this;
  }

  fire(type, arg) {
    try {
      this.handlers[type]?.(arg);
    } catch (err) {
      console.warn('tabtango link handler failed', type, err);
    }
  }

  async gather() {
    const pc = this.pc;
    if (pc.iceGatheringState === 'complete') return;
    await new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', check);
        resolve();
      };
      const check = () => pc.iceGatheringState === 'complete' && done();
      const timer = setTimeout(done, this.gatherTimeout);
      pc.addEventListener('icegatheringstatechange', check);
    });
  }

  /** Host: the first offer, with every candidate. Calling it again returns the same offer. */
  offer() {
    this._offer ??= (async () => {
      await this.pc.setLocalDescription(await this.pc.createOffer());
      await this.gather();
      return this.pc.localDescription.sdp;
    })();
    return this._offer;
  }

  /** Guest: answers the first offer. Idempotent: a repeated offer gets the same answer. */
  answer(sdp) {
    this._answer ??= (async () => {
      await this.pc.setRemoteDescription({ type: 'offer', sdp });
      this.remoteSet = true;
      const byMid = (mid) => this.pc.getTransceivers().find((t) => t.mid === mid) || null;
      const voice = byMid(voiceMid(sdp));
      const camera = byMid(cameraMid(sdp));
      for (const t of [voice, camera]) if (t) t.direction = 'sendrecv';
      this.tx = { voice, camera };
      await this.pc.setLocalDescription(await this.pc.createAnswer());
      await this.gather();
      this.watchOpen();
      return this.pc.localDescription.sdp;
    })();
    return this._answer;
  }

  /** Host: applies the guest's answer. A second answer is ignored and resolves false. */
  async complete(sdp) {
    if (this.answered || this.closed || this.pc.signalingState !== 'have-local-offer') return false;
    this.answered = true;
    try {
      await this.pc.setRemoteDescription({ type: 'answer', sdp });
    } catch (err) {
      this.answered = false;
      throw err;
    }
    this.remoteSet = true;
    this.maybeOpen();
    this.watchOpen();
    return true;
  }

  watchOpen(ms = 25000) {
    clearTimeout(this.openTimer);
    this.openTimer = setTimeout(() => !this.open && !this.closed && this.end('timeout'), ms);
  }

  /** Both DTLS fingerprints, local first. */
  fingerprints() {
    return [sdpFingerprint(this.pc.localDescription?.sdp), sdpFingerprint(this.pc.remoteDescription?.sdp)];
  }

  /** Which mid carries what, as the host sees it. Sent to the guest so it can label tracks. */
  mediaMap() {
    if (this.role !== 'host') return null;
    const voices = {};
    this.tx.relays.forEach((t, i) => {
      if (t.mid && this.relaySlots[i] !== null) voices[t.mid] = this.relaySlots[i];
    });
    const cams = {};
    this.tx.camRelays.forEach((t, i) => {
      if (t.mid && this.camSlots[i] !== null) cams[t.mid] = this.camSlots[i];
    });
    return { tab: this.tx.tab.mid, tabAudio: this.tx.tabAudio.mid, voice: this.tx.voice.mid, voices, cam: this.tx.camera.mid, cams };
  }

  /** Host: the shared tab's video and audio tracks, or null to stop sending. */
  async setTab(video, audio) {
    await this.tx.tab.sender.replaceTrack(video || null);
    await this.tx.tabAudio.sender.replaceTrack(audio || null);
    if (video) {
      try {
        const params = this.tx.tab.sender.getParameters();
        params.degradationPreference = 'maintain-resolution';
        if (params.encodings?.[0]) params.encodings[0].maxBitrate = 3_000_000;
        await this.tx.tab.sender.setParameters(params);
      } catch {}
    }
  }

  /** Both sides: this side's microphone, or null. */
  async setVoice(track) {
    if (this.tx?.voice) await this.tx.voice.sender.replaceTrack(track || null);
  }

  /** Both sides: this side's camera, or null. */
  async setCamera(track) {
    if (this.tx?.camera) await this.tx.camera.sender.replaceTrack(track || null);
  }

  /** Host: puts another guest's camera (from seat slot) on camera relay i, or clears it. */
  async setCamRelay(i, track, slot) {
    this.camSlots[i] = track ? slot : null;
    await this.tx.camRelays[i].sender.replaceTrack(track || null);
  }

  /** Host: puts another guest's voice (from seat slot) on relay i, or clears it. */
  async setRelay(i, track, slot) {
    this.relaySlots[i] = track ? slot : null;
    await this.tx.relays[i].sender.replaceTrack(track || null);
  }

  send(text) {
    if (this.ctl.readyState === 'open') this.ctl.send(text);
  }

  sendCursor(bytes) {
    if (this.cur.readyState === 'open' && this.cur.bufferedAmount < 64 * 1024) this.cur.send(bytes);
  }

  /** Connection facts: route, round trip and video counters on this end. */
  async stats() {
    const out = { byMid: {}, route: 'unknown', rtt: null, framesDecoded: 0, framesReceived: 0, videoBytesIn: 0, framesSent: 0, videoBytesOut: 0, audioBytesIn: 0, audioBytesOut: 0, frameWidth: 0, frameHeight: 0 };
    if (this.closed) return out;
    const report = await this.pc.getStats();
    let pairId = null;
    report.forEach((s) => {
      if (s.type === 'transport' && s.selectedCandidatePairId) pairId = s.selectedCandidatePairId;
    });
    report.forEach((s) => {
      if (s.type === 'candidate-pair' && (s.id === pairId || (!pairId && s.nominated && s.state === 'succeeded'))) {
        const l = report.get(s.localCandidateId);
        const r = report.get(s.remoteCandidateId);
        out.route = l?.candidateType === 'relay' || r?.candidateType === 'relay' ? 'relay' : 'direct';
        if (s.currentRoundTripTime != null) out.rtt = Math.round(s.currentRoundTripTime * 1000);
      }
      if (s.type === 'inbound-rtp' && s.kind === 'video') {
        out.byMid[s.mid] = { framesDecoded: s.framesDecoded || 0, bytes: s.bytesReceived || 0 };
        out.framesDecoded += s.framesDecoded || 0;
        out.framesReceived += s.framesReceived || 0;
        out.videoBytesIn += s.bytesReceived || 0;
        if (s.frameWidth) {
          out.frameWidth = s.frameWidth;
          out.frameHeight = s.frameHeight;
        }
      }
      if (s.type === 'outbound-rtp' && s.kind === 'video') {
        out.framesSent += s.framesSent || 0;
        out.videoBytesOut += s.bytesSent || 0;
      }
      if (s.type === 'inbound-rtp' && s.kind === 'audio') out.audioBytesIn += s.bytesReceived || 0;
      if (s.type === 'outbound-rtp' && s.kind === 'audio') out.audioBytesOut += s.bytesSent || 0;
    });
    return out;
  }

  end(reason) {
    if (this.closed) return;
    const wasOpen = this.open;
    this.closed = true;
    this.open = false;
    clearTimeout(this.openTimer);
    clearTimeout(this.lostTimer);
    try {
      this.pc.close();
    } catch {}
    this.fire(wasOpen ? 'close' : 'fail', reason);
  }

  close() {
    this.end('closed');
  }
}

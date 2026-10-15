// Copied from src/ by scripts/sync-core.mjs. Edit the file in src/ instead.
// ICE servers for every connection: public STUN first, then the TURN server a person may add in
// settings. No public TURN relay is built in, so a few strict networks need one of their own.

export const STUN_SERVERS = ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'];

const turnError = (reason, message) => Object.assign(new TypeError(message), { reason });

/** Checks a TURN entry from settings. Returns a normalized entry or throws with a reason. */
export function parseTurn({ urls, username = '', credential = '' } = {}) {
  const list = (Array.isArray(urls) ? urls : String(urls || '').split(/[\s,]+/)).map((u) => u.trim()).filter(Boolean);
  if (!list.length) throw turnError('empty', 'Add a TURN address such as turn:turn.example.com:3478');
  for (const u of list) {
    if (!/^(turns?|stun):[^\s/?#]+(:\d{1,5})?(\?transport=(udp|tcp))?$/i.test(u)) throw turnError('format', `"${u}" is not a TURN address`);
  }
  if (list.some((u) => /^turns?:/i.test(u)) && (!username || !credential)) throw turnError('auth', 'A TURN server needs a user name and a password');
  return { urls: list, username: String(username), credential: String(credential) };
}

/** Each STUN server as its own entry, in order, then the optional TURN server. */
export function buildIceServers(turn = null) {
  const out = STUN_SERVERS.map((urls) => ({ urls }));
  if (turn) out.push({ urls: turn.urls, username: turn.username, credential: turn.credential });
  return out;
}

/** Candidate types in an SDP blob: { host, srflx, relay, prflx }. */
export function candidateTypes(sdp) {
  const out = { host: 0, srflx: 0, relay: 0, prflx: 0 };
  for (const m of String(sdp || '').matchAll(/^a=candidate:.* typ (host|srflx|relay|prflx)/gm)) out[m[1]]++;
  return out;
}

/**
 * Asks one STUN server for this device's public address. Resolves true when a server
 * reflexive candidate arrives before the timeout.
 */
export function probeStun(url, { timeout = 4000, RTCPeerConnection: PC = globalThis.RTCPeerConnection } = {}) {
  return new Promise((resolve) => {
    let pc;
    try {
      pc = new PC({ iceServers: [{ urls: url }] });
    } catch {
      resolve(false);
      return;
    }
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try {
        pc.close();
      } catch {}
      resolve(ok);
    };
    const timer = setTimeout(() => finish(false), timeout);
    pc.onicecandidate = (e) => {
      if (!e.candidate) return finish(false);
      if (/ typ srflx/.test(e.candidate.candidate)) finish(true);
    };
    pc.createDataChannel('probe');
    pc.createOffer()
      .then((o) => pc.setLocalDescription(o))
      .catch(() => finish(false));
  });
}

/** Probes every STUN server at once. Resolves { ok, answered: [urls] }. */
export async function checkStun(options) {
  const results = await Promise.all(STUN_SERVERS.map((u) => probeStun(u, options)));
  const answered = STUN_SERVERS.filter((_, i) => results[i]);
  return { ok: answered.length > 0, answered };
}

/**
 * Why a connection did not open, as a key the interface turns into words:
 * 'offline', 'no-stun' (no public address here), 'peer-no-stun', 'strict-nat' or 'timeout'.
 */
export function diagnose({ localSdp, remoteSdp, online = true }) {
  if (!online) return 'offline';
  const local = candidateTypes(localSdp);
  const remote = candidateTypes(remoteSdp);
  if (!local.srflx && !local.relay) return 'no-stun';
  if (remoteSdp && !remote.srflx && !remote.relay) return 'peer-no-stun';
  if (local.relay && remote.relay) return 'timeout';
  return 'strict-nat';
}

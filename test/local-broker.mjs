// A minimal MQTT 3.1.1 broker over WebSocket for the browser test, so the test does not depend on
// public relays. It speaks just enough: CONNECT, SUBSCRIBE, PUBLISH (QoS 0), PINGREQ, DISCONNECT.
// It sees exactly what a public relay sees: a random topic and ciphertext.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { PacketReader, TYPES, encodeLength } from '../src/mqtt.js';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function frame(payload) {
  const len = payload.length;
  const head = len < 126 ? Buffer.from([0x82, len]) : len < 65536 ? Buffer.from([0x82, 126, len >> 8, len & 0xff]) : null;
  if (!head) {
    const h = Buffer.alloc(10);
    h[0] = 0x82;
    h[1] = 127;
    h.writeBigUInt64BE(BigInt(len), 2);
    return Buffer.concat([h, payload]);
  }
  return Buffer.concat([head, payload]);
}

export function startBroker(port = 0) {
  const subs = new Map(); // topic -> Set(client)
  const stats = { connects: 0, publishes: 0 };
  const server = createServer((_, res) => {
    res.writeHead(426);
    res.end();
  });
  server.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    const accept = createHash('sha1').update(key + GUID).digest('base64');
    const protocols = String(req.headers['sec-websocket-protocol'] || '').split(/\s*,\s*/);
    socket.write(['HTTP/1.1 101 Switching Protocols', 'Upgrade: websocket', 'Connection: Upgrade', `Sec-WebSocket-Accept: ${accept}`, ...(protocols.includes('mqtt') ? ['Sec-WebSocket-Protocol: mqtt'] : []), '', ''].join('\r\n'));
    const client = { socket, reader: new PacketReader(), topics: new Set() };
    let buf = Buffer.alloc(0);
    const send = (bytes) => socket.writable && socket.write(frame(Buffer.from(bytes)));
    const drop = () => {
      for (const t of client.topics) subs.get(t)?.delete(client);
      socket.destroy();
    };
    socket.on('error', drop);
    socket.on('close', drop);
    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      for (;;) {
        if (buf.length < 2) return;
        const op = buf[0] & 0x0f;
        let len = buf[1] & 0x7f;
        let off = 2;
        if (len === 126) {
          if (buf.length < 4) return;
          len = buf.readUInt16BE(2);
          off = 4;
        } else if (len === 127) {
          if (buf.length < 10) return;
          len = Number(buf.readBigUInt64BE(2));
          off = 10;
        }
        const masked = (buf[1] & 0x80) !== 0;
        const total = off + (masked ? 4 : 0) + len;
        if (buf.length < total) return;
        let data = buf.subarray(off + (masked ? 4 : 0), total);
        if (masked) {
          const mask = buf.subarray(off, off + 4);
          data = Buffer.from(data.map((b, i) => b ^ mask[i & 3]));
        }
        buf = buf.subarray(total);
        if (op === 0x8) return drop();
        if (op === 0x9) {
          socket.write(Buffer.concat([Buffer.from([0x8a, data.length]), data]));
          continue;
        }
        if (op !== 0x2 && op !== 0x0) continue;
        for (const p of client.reader.push(new Uint8Array(data))) {
          if (p.type === TYPES.CONNECT) {
            stats.connects++;
            send([0x20, 2, 0, 0]);
          } else if (p.type === TYPES.SUBSCRIBE) {
            const n = (p.body[2] << 8) | p.body[3];
            const topic = Buffer.from(p.body.subarray(4, 4 + n)).toString('utf8');
            if (!subs.has(topic)) subs.set(topic, new Set());
            subs.get(topic).add(client);
            client.topics.add(topic);
            send([0x90, 3, p.body[0], p.body[1], 0]);
          } else if (p.type === TYPES.PUBLISH) {
            stats.publishes++;
            const n = (p.body[0] << 8) | p.body[1];
            const topic = Buffer.from(p.body.subarray(2, 2 + n)).toString('utf8');
            const raw = Uint8Array.from([0x30, ...encodeLength(p.body.length), ...p.body]);
            for (const c of subs.get(topic) || []) c.socket.writable && c.socket.write(frame(Buffer.from(raw)));
          } else if (p.type === TYPES.PINGREQ) {
            send([0xd0, 0]);
          } else if (p.type === TYPES.DISCONNECT) {
            drop();
          }
        }
      }
    });
  });
  return new Promise((ok) =>
    server.listen(port, '127.0.0.1', () => {
      ok({ url: `ws://127.0.0.1:${server.address().port}/mqtt`, stats, close: () => server.close() });
    }),
  );
}

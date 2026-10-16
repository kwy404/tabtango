# Security

## What protects a room

- **Direct and encrypted.** Media, chat and cursors travel over WebRTC, encrypted with DTLS and SRTP between the host and each guest. There is no server of ours in the path.
- **Six words.** They carry 66 random bits and last ten minutes. PBKDF2 (100,000 rounds) and HKDF turn them into a relay topic and an AES-GCM key; the public relays only see that topic and ciphertext. Replayed, stale or altered handshake messages are dropped.
- **Confirmation words.** Both screens show six words made from both DTLS certificate fingerprints. Someone who overheard the invite has their own certificate, so their words differ, and the host does not let them in.
- **The host decides.** Nobody receives the stream, chat or cursors before the host lets them in. A room holds at most five people.
- **No remote control.** Guests can point; nothing they send can click, type or scroll on the host's computer. The extension only draws, and all its messages are checked against a fixed list of types and value ranges.
- **Follow me** only passes web addresses, removes user names and passwords from them, can drop the query string, and asks the host before each one goes out.

## Reporting a problem

Please report security issues privately through a GitHub security advisory on this repository, or by contacting the author on [GitHub](https://github.com/kwy404). Include steps to reproduce. You will get an answer within a few days.

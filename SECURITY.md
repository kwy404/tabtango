# Security

## What protects a room

- **Direct and encrypted.** Media, chat and cursors travel over WebRTC, encrypted with DTLS and SRTP between the host and each guest. There is no server of ours in the path.
- **Six words.** They carry 66 random bits and last ten minutes, or until the host closes the door. PBKDF2 (100,000 rounds) and HKDF turn them into a relay topic and an AES-GCM key; the public relays only see that topic and ciphertext. Replayed, stale or altered handshake messages are dropped, and so is anything sealed with another key, so a relay user without the words cannot even knock.
- **The words are the only check.** The host makes a separate WebRTC offer for each guest, and the offer and the guest's answer travel sealed with the key from the words. The DTLS certificate fingerprints inside them bind each encrypted connection to a device that knew the words. As soon as that connection opens, the guest is in the room: there are no confirmation words, no approval and no prompt.
- **The host stays in charge of the room.** A room holds at most five people. The host sees everyone in the people list, can remove anyone, and can close the door or make new words at any time.
- **No remote control.** Guests can point; nothing they send can click, type or scroll on the host's computer. The extension only draws, and all its messages are checked against a fixed list of types and value ranges.
- **Follow me** only passes web addresses, removes user names and passwords from them, can drop the query string, and asks the host before each one goes out.

## Limits

- Anyone who has the six words, the QR code or the link while the door is open can join, up to the free seats, without being approved. Someone who saw them over your shoulder, in a shared chat or in a screenshot can get in too. Share them only with the people you mean, and close the door once everyone is in.
- Private is not anonymous: guests connect straight to the host and can see the host's network address, and the host sees theirs.
- Anyone in the room can record what they see or hear with another program.

## Reporting a problem

Please report security issues privately through a GitHub security advisory on this repository, or by contacting the author on [GitHub](https://github.com/kwy404). Include steps to reproduce. You will get an answer within a few days.

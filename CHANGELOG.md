# Changelog

## 0.1.0

First release.

- Rooms of up to five people, joined with six words, a QR code or an invite link (the words travel in the link's hash and are cleared from the address bar), with six confirmation words from both ends and a host who lets each guest in. A pasted phrase or link spreads one word per box.
- Tab sharing with sound (or a window or screen), streamed straight from the host to every guest over WebRTC.
- The pointer layer: everyone's colored cursor, smoothed on arrival, click ripples and a laser pointer over the stream.
- Voice with Strong noise suppression in an AudioWorklet by default, Standard and Off modes, a gate sensitivity setting and a mic test.
- Mute, camera off and device pickers for microphone, camera and speaker that apply mid call.
- One accessible context menu (right click, long press, Menu key or Shift+F10) on the shared view, people and chat messages: point here, follow a pointer, copy the page link, local volume and mute, a driver whose pointer leads, copy, reply and react.
- Camera tiles, chat with replies and reactions, and "point at this" messages that flash a spot on the shared tab.
- Follow me: send the page you are on so guests can open it in their own browser.
- An optional Manifest V3 extension that draws guests' cursors, ripples and flashes on the real shared tab and offers the tab's address. No remote control.
- An installable app in English and Portuguese with a guest view for phones, and a landing page in both languages.
- Unit tests for the cursor protocol, pairing, room rules, noise suppression and the extension, and a browser test with two profiles and fake media.

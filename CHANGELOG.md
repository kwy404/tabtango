# Changelog

## 0.3.0 (2026-12-04)

Joining is one step.

- Friends paste or type the six words, scan the QR code or open the invite link, and they are in the room. There are no confirmation words to compare and no "let in" button for the host, and a second or third friend joins the same way.
- The invite closes on its own when a friend arrives, so the host is back on the shared tab. The door stays open for the next friend until you close it or the ten minutes run out.
- The six words still do the security work: the handshake is sealed with a key made from them, so someone on the public relays without the words cannot get in. Because nothing is checked after the words, share them only with the people you mean and close the door once everyone is in. You can remove anyone from the people list.
- The website, the READMEs, the illustration of the invite and SECURITY.md describe the new flow, in all four languages.

## 0.2.0 (2026-12-04)

Spanish and Japanese, controls that look the same in every browser, and a new website.

- The app and the extension now speak four languages: English, Portuguese, Spanish and Japanese. The language shows as a listbox of the four names (in the header and in Settings), and Japanese loads its fonts only when chosen. The extension has Spanish and Japanese messages for its popup.
- Microphone, camera, speaker and language pickers, the "drop the page query" switch and the cursor smoothing slider are now Voodoo.js components, so they no longer change with the browser. They work with the keyboard (arrows, Page Up and Down, Home, End) and name themselves for screen readers.
- Fixed: turning the "drop the page query" switch on did not stick, because the native change event also reached it.
- New look for the app: a dance manual palette in light and dark, a display face for headings, and light and dark that stay put when a browser forces dark mode on pages.
- A new website in English, Portuguese, Spanish and Japanese with a practice floor where you try the pointer layer with three pretend guests, a checksum you can copy for the extension download, and a plain list of limits and permissions. It sets hreflang, canonical addresses, a sitemap with alternates and a page for missing addresses.
- Redrawn art: banners, illustrations, icons and the parakeets as printed plates, in a light and a dark version.
- The READMEs exist in four languages.
- New checks: the website strings of all four languages must match, with search friendly titles, and every link, image and SVG file is verified.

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

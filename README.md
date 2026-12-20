<p align="center"><a href="https://github.com/sponsors/kwy404"><img src="https://img.shields.io/badge/Sponsor-kwy404-EA4AAA?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor kwy404 on GitHub"></a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <img src="assets/banner.svg" width="880" alt="tabtango banner: Lino and Lua, two parakeets, dance tango while three colored cursors dance across a shared browser tab">
  </picture>
</p>

<h1 align="center">tabtango: browse a tab together</h1>

<p align="center">
  <a href="https://kwy404.github.io/tabtango/app/"><b>Open the app</b></a> &middot;
  <a href="https://kwy404.github.io/tabtango/">Website</a> &middot;
  <a href="https://kwy404.github.io/tabtango/#download">Get the extension</a>
</p>

<p align="center">
  <b>English</b> &middot; <a href="i18n/README.pt-BR.md">Português</a> &middot; <a href="i18n/README.es.md">Español</a> &middot; <a href="i18n/README.ja.md">日本語</a>
</p>

Share one browser tab with up to four friends. They watch it live with its sound, talk with you, chat, and point at it with their own colored cursors. Everything goes straight between browsers over WebRTC: no account, no install, no server of ours.

## How it works

<table>
  <tr>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/illustrations/share-tab-dark.svg"><img src="assets/illustrations/share-tab.svg" alt="A shared tab under two spotlights, streaming to three friends"></picture><br><b>1. Share a tab</b><br>Start a room and pick the tab to show. Its sound comes along.</td>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/illustrations/six-words-dark.svg"><img src="assets/illustrations/six-words.svg" alt="Six words, a QR code or a link, and the friend is in the room"></picture><br><b>2. Friends join three ways</b><br>Six words, a QR code or an invite link, all carrying the same words. Your friend pastes them, scans the code or opens the link and is in the room, with nothing to confirm.</td>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/illustrations/pointer-layer-dark.svg"><img src="assets/illustrations/pointer-layer.svg" alt="Colored cursors, click ripples and a laser trail over the stream"></picture><br><b>3. Point, talk and follow</b><br>Cursors, click ripples and a laser over the stream, voice, cameras and chat.</td>
  </tr>
</table>

## What you get

The [website](https://kwy404.github.io/tabtango/) has a practice floor where you can try the pointer layer with three pretend guests before you open the app.

| | |
| --- | --- |
| <img src="assets/icons/light/share-tab.svg" width="28" alt=""> **Tab sharing with sound** | A browser tab (or a window or screen) at up to 1080p and 30 frames per second. |
| <img src="assets/icons/light/pointer.svg" width="28" alt=""> **The pointer layer** | Everyone's cursor in their seat color, smoothed on arrival, with click ripples and a laser. |
| <img src="assets/icons/light/six-words.svg" width="28" alt=""> **Six words, a QR code or a link** | The link carries the words after the `#`, which browsers never send to any server, and opening it goes straight into the room. There is no second check: the words are the ticket, so share them only with the people you mean. |
| <img src="assets/icons/light/voice.svg" width="28" alt=""> **Voice with Strong noise suppression** | Our own suppressor runs in an AudioWorklet by default: hum, hiss, fans and keyboard clicks stay out. A mic test lets you hear yourself. |
| <img src="assets/icons/light/chat.svg" width="28" alt=""> **Chat, replies, reactions, "point at this"** | A message can carry a spot on the shared tab that flashes on every screen. |
| <img src="assets/icons/light/people.svg" width="28" alt=""> **Cameras and device pickers** | Up to five small cameras next to the stage. Mute, camera off, and a picker for microphone, camera and speaker (where the browser allows it) that works mid call. |
| <img src="assets/icons/light/spotlight.svg" width="28" alt=""> **A right click menu** | Right click, long press or Shift+F10: point here, follow someone's pointer with a zoomed view, copy the page link, set a person's volume or mute them for you, make someone the driver, copy, reply and react. |
| <img src="assets/icons/light/follow.svg" width="28" alt=""> **Follow me** | Send the page you are on; guests open it in their own browser. |
| <img src="assets/icons/light/install.svg" width="28" alt=""> **Installable, four languages** | A PWA in English, Portuguese, Spanish and Japanese, with a guest view made for phones. Its pickers, switches and sliders are Voodoo.js components, so they look the same in every browser. |

## The optional extension

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/illustrations/extension-dark.svg">
    <img src="assets/illustrations/extension.svg" width="560" alt="The extension draws guests' cursors on the real shared tab">
  </picture>
</p>

A web page cannot see or draw on another tab. Without the extension, your friends' cursors appear in the app, on top of the stream. With it, they also appear on the real tab you share, and the address of that tab is offered for "follow me".

Download the zip from the [website](https://kwy404.github.io/tabtango/#download) (its SHA-256 is shown there) or use the `extension/` folder, then:

1. Unzip it into a folder you keep.
2. Open your browser's extensions page and switch on developer mode.
3. Choose **Load unpacked** and pick the `tabtango-extension` folder.

It is installed by hand because it is not in any extension store. It works in desktop browsers that load an unpacked Manifest V3 extension from a folder; browsers that only accept signed extensions are not supported yet.

| Permission | Why |
| --- | --- |
| `activeTab` | Draw on a tab only after you click the extension's button on that tab. No access to other tabs. |
| `scripting` | Put the overlay on that one tab when you ask. |
| `storage` | Remember which tab shows the overlay while the browser is open (session storage only). |
| Content script on the tabtango app pages | Lets the app hand cursor positions to the extension. It runs nowhere else. |
| Optional: access to sites | Only if you turn on "Follow me across pages", so the overlay comes back after a page load. |

**No remote control, on purpose.** Guests can point, but nobody can click, type or scroll in your browser, with or without the extension. Letting other people drive a logged in browser would put your accounts at risk.

## Honest limits

- The driver leads with a highlighted pointer. Nobody, driver included, can click, type or scroll in the host's browser.
- tabtango sees the shared tab only as video. It cannot read or change the page.
- Hosting needs a desktop browser that can share a tab. Phones and tablets join as guests.
- Tab sound needs the "also share audio" option on when you pick the tab.
- Picking a speaker needs a browser that lets a page choose one; elsewhere sound plays on the system speaker.
- The host sends video to each guest, so the host's upload matters. A room holds five people.
- To find each other, both sides pass one encrypted handshake through public MQTT relays. They see a random topic and ciphertext only, and are left as soon as you connect.
- Most connections are direct. Strict networks may need your own TURN server (Settings).

## Under the hood

- **Pairing:** six BIP39 words (66 bits). PBKDF2 and HKDF turn them into a relay topic and an AES-GCM key. The host makes one WebRTC offer per guest, and the offer and the answer travel sealed with that key, so the DTLS fingerprints they carry bind each connection to someone who knew the words. A guest is in the room as soon as its connection opens.
- **Topology:** a star. Each guest has one connection to the host, which passes on chat, cursors, voices and cameras. All media slots are in the first offer, so nothing is renegotiated.
- **Cursors:** 9 byte packets on an unordered, no retransmit data channel. Coordinates are normalized to the video frame (letterboxing included), sent at most 30 times a second with the last position never lost, and drawn about 90 ms in the past between the two samples around that moment.
- **Art:** the banner, the dancing parakeets and the illustrations above are SVG files that animate with CSS inside the SVG, and stand still when your system asks for reduced motion.
- **ICE:** STUN at `stun.cloudflare.com:3478`, then two more public STUN servers, checked at start; an optional TURN server of your own.

## Develop

```bash
npm install
npm run serve          # http://127.0.0.1:8080/tabtango/
npm test               # unit tests: cursor protocol, pairing, room rules, DSP, extension
npm run e2e            # two browser profiles, fake media, a shared test tab
npm run lint && npm run rules
```

`src/` holds the shared modules; `npm run core` copies them to `docs/app/core/` and the cursor module to the extension. `npm run pack:extension` builds the zip, `npm run site` the website in four languages (`npm run site:check` checks the strings, the pages and every link), `npm run art` the art.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/dance-dark.svg">
    <img src="assets/brand/dance.svg" width="360" alt="Lino and Lua sway in a spotlight: Lino leads with a rose in his beak and a wing around Lua">
  </picture>
</p>

## Author

Made by Alexandre Kohler: [GitHub](https://github.com/kwy404) and [LinkedIn](https://www.linkedin.com/in/alexandre-silva-173687256/). The site and the app are built with [Monsoon](https://kwy404.github.io/monsoon/), [Voodoo.js](https://kwy404.github.io/Voodoo.js/) and [glyphfox](https://kwy404.github.io/glyphfox/).

More from kwy404: [Monsoon](https://kwy404.github.io/monsoon/), [Voodoo.js](https://kwy404.github.io/Voodoo.js/), [kastor](https://kwy404.github.io/kastor/), [fontsketch](https://kwy404.github.io/fontsketch/), [filefinch](https://kwy404.github.io/filefinch/), [howlden](https://kwy404.github.io/howlden/), [installkite](https://kwy404.github.io/installkite/), [a11ymedic](https://kwy404.github.io/a11ymedic/), [cookieowl](https://kwy404.github.io/cookieowl/).

## License

[MIT](LICENSE)

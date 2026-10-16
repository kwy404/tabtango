// The tabtango icon set: 24 x 24, 1.5px lines, round caps, one dusty teal accent per icon.
// Each icon is [name, line paths, accent paths]. The app inlines the same shapes as a sprite.

export const ICONS = [
  ['share-tab', '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 9h18M7 5v4"/>', '<path d="M12 16.5v-5M9.8 13.4 12 11.2l2.2 2.2"/>'],
  ['pointer', '<path d="M5 3.5 18.5 12l-6 1.4L9.5 20z"/>', '<circle cx="18.5" cy="18.5" r="1.4"/>'],
  ['laser', '<path d="M4 20c4-1 6-4 8-8s4-6.5 8-8"/>', '<circle cx="20" cy="4" r="1.8"/>'],
  ['ripple', '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7" stroke-dasharray="2 2.6"/>', '<circle cx="12" cy="12" r="10.2"/>'],
  ['six-words', '<rect x="3" y="6" width="5" height="4" rx="1"/><rect x="9.5" y="6" width="5" height="4" rx="1"/><rect x="16" y="6" width="5" height="4" rx="1"/><rect x="3" y="14" width="5" height="4" rx="1"/><rect x="9.5" y="14" width="5" height="4" rx="1"/>', '<rect x="16" y="14" width="5" height="4" rx="1"/>'],
  ['qr', '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2M20 14v2M14 20h2"/>', '<path d="M18 18h2v2"/>'],
  ['confirm', '<path d="M4 7h7M4 12h7M4 17h7M13 7h7M13 12h7M13 17h4"/>', '<path d="m17.5 17.5 1.5 1.5 3-3"/>'],
  ['voice', '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>', '<path d="M20.5 7.5c.7 1 .7 2 0 3"/>'],
  ['chat', '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V16H6.5A2.5 2.5 0 0 1 4 13.5z"/>', '<path d="M8.5 10h.01M12 10h.01M15.5 10h.01"/>'],
  ['follow', '<path d="M7 4c-1.8 0-3 1.6-3 3.6 0 2.3 1.4 4.4 3 4.4s2.2-1.6 2.2-3.6C9.2 6 8.6 4 7 4zM5.5 15.5 7 18"/>', '<path d="M16.5 9c-1.6 0-2.4 1.8-2.4 3.6 0 1.9.8 3.6 2.4 3.6s3.1-2.1 3.1-4.4c0-1.6-1.3-2.8-3.1-2.8zM15 19.5l1.6 1.5"/>'],
  ['extension', '<path d="M9 4.5h2.5a1.5 1.5 0 1 1 3 0H17A1.5 1.5 0 0 1 18.5 6v2.5a1.5 1.5 0 1 1 0 3V14a1.5 1.5 0 0 1-1.5 1.5h-2.5a1.5 1.5 0 1 0-3 0H9A1.5 1.5 0 0 1 7.5 14v-2.5a1.5 1.5 0 1 0 0-3V6A1.5 1.5 0 0 1 9 4.5z"/>', '<path d="M5 20h14"/>'],
  ['no-control', '<path d="M5 3.5 18.5 12l-6 1.4L9.5 20z"/>', '<path d="M3 21 21 3"/>'],
  ['peer', '<circle cx="5.5" cy="12" r="2.5"/><circle cx="18.5" cy="12" r="2.5"/>', '<path d="M8.5 12h7" stroke-dasharray="1.6 2"/>'],
  ['shield', '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/>', '<path d="m9 12 2 2 4-4"/>'],
  ['people', '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/>', '<circle cx="16.5" cy="9.5" r="2.5"/><path d="M15.5 14.2A4.6 4.6 0 0 1 21 19"/>'],
  ['offline', '<path d="M4 8.5a12 12 0 0 1 16 0M7 12a7.5 7.5 0 0 1 10 0"/>', '<circle cx="12" cy="16" r="1.4"/><path d="M3 3l18 18"/>'],
  ['install', '<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M10.5 18h3"/>', '<path d="M12 7v6M9.8 10.8 12 13l2.2-2.2"/>'],
  ['unzip', '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/>', '<path d="M10.5 6v1.5M10.5 9v1.5M10.5 12v1.5"/><rect x="9" y="15" width="3" height="3.5" rx=".8"/>'],
  ['dev-mode', '<rect x="3" y="8" width="18" height="8" rx="4"/>', '<circle cx="17" cy="12" r="2.4"/>'],
  ['load-folder', '<path d="M3 8a2 2 0 0 1 2-2h4.5l2 2H19a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', '<path d="M12 16.5v-5M9.8 13.4 12 11.2l2.2 2.2"/>'],
  ['download', '<path d="M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15"/>', '<path d="M12 4v11M8 11l4 4 4-4"/>'],
  ['spotlight', '<path d="M9 3h6l4 17H5z"/>', '<path d="M8 20h8" /><circle cx="12" cy="3" r="1.2"/>'],
];

export function iconSvg([name, line, accent], { stroke = '#2b3542', accentColor = '#3f6d69', size = 48 } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" role="img"><title>${name.replace(/-/g, ' ')}</title><g stroke="${stroke}">${line}</g><g stroke="${accentColor}">${accent}</g></svg>\n`;
}

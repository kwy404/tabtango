// The toolbar popup. Opening it on a tab grants temporary access to that one tab (activeTab),
// which is what lets the extension draw the overlay there.

const $ = (id) => document.getElementById(id);
const t = (key) => chrome.i18n.getMessage(key) || key;
const FOLLOW_ORIGINS = { origins: ['https://*/*', 'http://*/*'] };

document.documentElement.lang = chrome.i18n.getUILanguage();
for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const ask = (msg) => chrome.runtime.sendMessage(msg);
const isPage = tab?.url && /^https?:/.test(tab.url);

function show(s) {
  const here = s.stage && s.url === tab?.url;
  $('status').textContent = !s.apps ? t('statusNoApp') : s.stage ? (here ? t('statusHere') : t('statusElsewhere')) : t('statusIdle');
  $('stop').hidden = !s.stage;
  $('use').disabled = !isPage;
  $('send').disabled = !isPage;
  $('follow').checked = !!s.autoFollow;
}

show(await ask({ type: 'status' }));
if (!isPage) $('note').textContent = t('notAPage');

$('use').onclick = async () => {
  const r = await ask({ type: 'use-tab', tabId: tab.id, url: tab.url, title: tab.title });
  if (r.type === 'error') $('note').textContent = t('noAccess');
  else {
    $('note').textContent = t('usingTab');
    show(r);
  }
};

$('stop').onclick = async () => show(await ask({ type: 'stop-stage' }));

$('send').onclick = async () => {
  const r = await ask({ type: 'send-page', tabId: tab.id, url: tab.url, title: tab.title });
  $('note').textContent = r.sent ? t('pageSent') : t('notAPage');
};

$('follow').onchange = async (e) => {
  let on = e.target.checked;
  if (on) on = await chrome.permissions.request(FOLLOW_ORIGINS).catch(() => false);
  else await chrome.permissions.remove(FOLLOW_ORIGINS).catch(() => {});
  show(await ask({ type: 'auto-follow', on }));
};

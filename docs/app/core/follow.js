// Copied from src/ by scripts/sync-core.mjs. Edit the file in src/ instead.
// "Follow me": the host can send the address of the shared page so guests open it in their own
// browser. Only ordinary web pages are passed on, any user name and password in the address are
// removed, and the host may choose to drop the query string, which can carry private data.

export const URL_MAX = 2048;

/**
 * Returns { href, host, path } for an address that is safe to show and open, or null.
 * options.dropQuery removes everything after "?" and the fragment.
 */
export function safeFollowUrl(input, { dropQuery = false } = {}) {
  if (typeof input !== 'string' || !input || input.length > URL_MAX) return null;
  let url;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!url.hostname) return null;
  url.username = '';
  url.password = '';
  if (dropQuery) {
    url.search = '';
    url.hash = '';
  }
  const href = url.href;
  if (href.length > URL_MAX) return null;
  const path = url.pathname === '/' ? '' : url.pathname;
  return { href, host: url.host, path: (path + url.search).slice(0, 80) };
}

/** True when two addresses lead to the same page, ignoring the fragment. */
export function samePage(a, b) {
  try {
    const x = new URL(a);
    const y = new URL(b);
    x.hash = '';
    y.hash = '';
    return x.href === y.href;
  } catch {
    return false;
  }
}

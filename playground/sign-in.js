// @ts-check
/**
 * Sign in with OpenRouter (OAuth with PKCE): the person approves on their page
 * and comes back with a code, which this tab alone can trade for a key.
 * https://openrouter.ai/docs/guides/overview/auth/oauth
 */

const PENDING = 'telos-sign-in';
/** @typedef {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} Store */

/** @param {Uint8Array} bytes */
const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Where to send the person. @param {string} back @param {Store} tab */
export async function startSignIn(back, tab) {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  tab.setItem(PENDING, verifier);
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const url = new URL('https://openrouter.ai/auth');
  url.search = String(new URLSearchParams({ callback_url: back, code_challenge: base64url(new Uint8Array(hash)), code_challenge_method: 'S256' }));
  return url.href;
}

/** The key, if the person has just come back from signing in. @param {string} search @param {Store} tab @param {typeof fetch} [send] @returns {Promise<string | undefined>} */
export async function finishSignIn(search, tab, send = fetch) {
  const code = new URLSearchParams(search).get('code');
  const verifier = tab.getItem(PENDING);
  if (!code || !verifier) return undefined;
  tab.removeItem(PENDING);
  const res = await send('https://openrouter.ai/api/v1/auth/keys', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
  });
  const { key } = await res.json().catch(() => ({}));
  if (!res.ok || !key) throw new Error(`OpenRouter did not accept that (${res.status}). Please sign in again.`);
  return key;
}

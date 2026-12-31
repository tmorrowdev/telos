/** Who the page talks to, and signing in: the key stays in this tab. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { finishSignIn, startSignIn } from '../playground/sign-in.js';
import { createConnection } from '../playground/connection.js';

const store = () => {
  const kept = new Map<string, string>();
  return { kept, getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
};

test('signing in sends a challenge, and trades the code for a key with its secret', async () => {
  const tab = store();
  const to = new URL(await startSignIn('http://localhost:5173/telos/', tab));
  assert.equal(to.origin + to.pathname, 'https://openrouter.ai/auth');
  const verifier = [...tab.kept.values()][0];
  assert.ok(verifier.length >= 43);
  assert.equal(to.searchParams.get('code_challenge'), createHash('sha256').update(verifier).digest('base64url'));
  assert.equal(to.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(to.searchParams.get('callback_url'), 'http://localhost:5173/telos/');
  assert.ok(!to.href.includes(verifier));

  let sent: any;
  const fetch = async (url: string, init: any) => ((sent = { url, ...JSON.parse(init.body) }), Response.json({ key: 'sk-or-1' }));
  assert.equal(await finishSignIn('?code=abc', tab, fetch as never), 'sk-or-1');
  assert.deepEqual(sent, { url: 'https://openrouter.ai/api/v1/auth/keys', code: 'abc', code_verifier: verifier, code_challenge_method: 'S256' });
  assert.equal(tab.kept.size, 0, 'the secret is used once');
});

test('a code this tab did not ask for is ignored', async () => {
  const fetch = async () => assert.fail('nothing is sent');
  assert.equal(await finishSignIn('?code=planted', store(), fetch as never), undefined);
  assert.equal(await finishSignIn('', store(), fetch as never), undefined);
});

test('a refused code says so', async () => {
  const tab = store();
  await startSignIn('http://localhost/', tab);
  await assert.rejects(finishSignIn('?code=old', tab, (async () => Response.json({}, { status: 403 })) as never), /sign in again/i);
});

test('keys stay in the tab, one for each service; choices are remembered', () => {
  const [tab, disk] = [store(), store()];
  const mine = createConnection(tab, disk);
  mine.set({ provider: 'anthropic', key: 'secret-a' });
  mine.set({ provider: 'openai', key: 'secret-b', model: 'm' });
  assert.equal(mine.get().key, 'secret-b');
  mine.set({ provider: 'anthropic' });
  assert.equal(mine.get().key, 'secret-a');
  assert.ok(![...disk.kept.values()].join().includes('secret'));
  assert.equal(createConnection(store(), disk).get().provider, 'anthropic');
  assert.equal(createConnection(store(), disk).model(), undefined, 'no key, no model');
  assert.equal(typeof mine.model(), 'function');
});

test('a key is never sent to an address the person changed it for', () => {
  const mine = createConnection(store(), store());
  mine.set({ provider: 'other', url: 'https://a.example/v1', key: 'secret', model: 'm' });
  mine.set({ url: 'https://b.example/v1' });
  assert.equal(mine.get().key, '');
});

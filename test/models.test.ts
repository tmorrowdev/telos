/** The model adapters: messages in, text out, however the stream is cut. */
import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { anthropic } from '../models/anthropic.js';
import { compatible } from '../models/compatible.js';

const collect = async (stream: AsyncIterable<string>) => {
  let out = '';
  for await (const text of stream) out += text;
  return out;
};
const sse = (...events: unknown[]) => events.map((e) => `data: ${typeof e === 'string' ? e : JSON.stringify(e)}\n\n`).join('');
/** Answers the next fetch, a few bytes at a time, and keeps what was asked. */
function answer(t: TestContext, body: string, init: ResponseInit = {}, size = 7) {
  const seen: { url?: string; headers?: any; body?: any; cancelled?: boolean } = {};
  t.mock.method(globalThis, 'fetch', async (url: string, options: any) => {
    Object.assign(seen, { url, headers: options.headers, body: JSON.parse(options.body) });
    const bytes = new TextEncoder().encode(body);
    let at = 0;
    const stream = new ReadableStream({
      pull(c) {
        if (at >= bytes.length) return c.close();
        c.enqueue(bytes.slice(at, (at += size)));
      },
      cancel: () => void (seen.cancelled = true),
    });
    return new Response(stream, init);
  });
  return seen;
}
const ask = { system: 'Be brief.', messages: [{ role: 'user' as const, content: 'Hi' }] };
const said = (content: string) => ({ choices: [{ delta: { content } }] });

test('compatible: text arrives whole, though letters and lines are cut', async (t) => {
  const seen = answer(t, `: waiting\r\n\r\n${sse(said('Olá '), { choices: [{ delta: {} }] }, said('✓'), '[DONE]')}`, {}, 3);
  assert.equal(await collect(compatible({ url: 'https://a.example/v1/', key: 'k', model: 'm' })(ask)), 'Olá ✓');
  assert.equal(seen.url, 'https://a.example/v1/chat/completions');
  assert.equal(seen.headers.authorization, 'Bearer k');
  assert.deepEqual(seen.body, { model: 'm', stream: true, messages: [{ role: 'system', content: 'Be brief.' }, { role: 'user', content: 'Hi' }] });
});

test('compatible: a model on this machine needs no key', async (t) => {
  const seen = answer(t, sse(said('ok')));
  await collect(compatible({ url: 'http://localhost:11434/v1', model: 'm' })(ask));
  assert.ok(!('authorization' in seen.headers));
});

test('anthropic: only the words of the answer, and the header browsers need', async (t) => {
  const seen = answer(t, sse({ type: 'message_start' }, { type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: 'hmm' } }, { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Hello' } }, { type: 'message_delta', delta: { stop_reason: 'end_turn' } }));
  assert.equal(await collect(anthropic({ key: 'k', model: 'm' })(ask)), 'Hello');
  assert.equal(seen.headers['x-api-key'], 'k');
  assert.equal(seen.headers['anthropic-dangerous-direct-browser-access'], 'true');
  assert.equal(seen.body.system, 'Be brief.');
  assert.ok(seen.body.max_tokens > 0);
});

test('a refusal is told in the service\'s words', async (t) => {
  answer(t, JSON.stringify({ error: { message: 'No credits left' } }), { status: 402 });
  await assert.rejects(collect(compatible({ url: 'https://a.example/v1', model: 'm' })(ask)), /a\.example answered 402: No credits left/);
});

test('an error or a cut-off in the middle of an answer is not taken for the end of it', async (t) => {
  answer(t, sse(said('half'), { error: { message: 'Provider went away' } }));
  await assert.rejects(collect(compatible({ url: 'https://a.example/v1', model: 'm' })(ask)), /Provider went away/);
  answer(t, sse(said('half'), { choices: [{ delta: {}, finish_reason: 'length' }] }));
  await assert.rejects(collect(compatible({ url: 'https://a.example/v1', model: 'm' })(ask)), /ran out of room/);
  answer(t, sse({ type: 'message_delta', delta: { stop_reason: 'max_tokens' } }));
  await assert.rejects(collect(anthropic({ key: 'k', model: 'm' })(ask)), /ran out of room/);
  answer(t, sse({ type: 'message_delta', delta: { stop_reason: 'refusal' } }));
  await assert.rejects(collect(anthropic({ key: 'k', model: 'm' })(ask)), /declined/);
});

test('a service that is not there is named', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('Failed to fetch');
  });
  await assert.rejects(collect(compatible({ url: 'http://localhost:11434/v1', model: 'm' })(ask)), /localhost:11434 could not be reached/);
});

test('leaving early lets go of the stream', async (t) => {
  const seen = answer(t, sse(said('a'), said('b'), said('c')));
  for await (const _ of compatible({ url: 'https://a.example/v1', model: 'm' })(ask)) break;
  assert.ok(seen.cancelled);
});

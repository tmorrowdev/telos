/** The build loop with a scripted model: any function from messages to text will do. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from '../core/build.js';
import { ask, createServices } from '../core/services.js';
import { telos } from './helpers.ts';

type Request = { system: string; messages: Array<{ role: string; content: string }>; signal?: AbortSignal };
/** Says each reply in turn, a few letters at a time. */
function scripted(...replies: string[]) {
  const asked: Request[] = [];
  const model = async function* (request: Request) {
    asked.push(structuredClone({ system: request.system, messages: request.messages }));
    const reply = replies.shift() ?? '';
    for (let i = 0; i < reply.length; i += 5) yield reply.slice(i, i + 5);
  };
  return { asked, model };
}
const good = telos('todo-list');
const block = (source: string, words = 'A to-do list.') => `${words}\n\n\`\`\`telos\n${source}\n\`\`\``;

test('a program with a mistake goes back with its errors, by line, until it is right', async () => {
  const { asked, model } = scripted(block(good.replace('? draft', '? drafft')), block(good));
  const tries: number[] = [];
  const { program, words } = await build({ model, request: 'a to-do list', onErrors: (errors: string[]) => tries.push(errors.length) });
  assert.equal(program.source.trim(), good.trim());
  assert.equal(words, 'A to-do list.');
  assert.deepEqual(tries, [1]);
  assert.equal(asked.length, 2);
  assert.deepEqual(asked[1].messages.map((m) => m.role), ['user', 'assistant', 'user']);
  assert.match(asked[1].messages[2].content, /line \d+/);
});

test('the source can be drawn as it is written, and never shows the fence', async () => {
  const seen: string[] = [];
  await build({ model: scripted(block(good)).model, request: 'x', onSource: (s: string) => seen.push(s) });
  assert.ok(seen.length > 5);
  for (const s of seen) assert.ok(good.startsWith(s.trimEnd()), s);
});

test('a model that forgets the fence, or thinks aloud, is still understood', async () => {
  assert.ok((await build({ model: scripted(good).model, request: 'x' })).program);
  assert.ok((await build({ model: scripted(`<think>\n\`\`\`\nnot this\n\`\`\`\n</think>\n${block(good)}`).model, request: 'x' })).program);
});

test('a change sends the source as it stands', async () => {
  const { asked, model } = scripted(block(good));
  await build({ model, request: 'add dates', current: 'x = 1' });
  assert.match(asked[0].messages[0].content, /x = 1[\s\S]*add dates/);
});

test('it gives up after a few tries, and says what was wrong', async () => {
  const { asked, model } = scripted(...Array(9).fill('Sorry, I cannot.'));
  await assert.rejects(build({ model, request: 'x', tries: 3 }), /after 3 tries/);
  assert.equal(asked.length, 3);
});

test('a cancelled build stops, whatever the model does', async () => {
  const stop = new AbortController();
  const model = async function* () {
    yield '```telos\n';
    stop.abort();
    yield '# "late"\n';
  };
  const seen: string[] = [];
  await assert.rejects(build({ model, request: 'x', signal: stop.signal, onSource: (s: string) => seen.push(s) }), { name: 'AbortError' });
  assert.deepEqual(seen.filter((s) => s.includes('late')), []);
});

test('an app\'s question to a model comes back in the shape it asked for', async () => {
  const output = { type: 'object', properties: { value: { type: 'array', items: { type: 'string' } } } };
  const { asked, model } = scripted('Here you go:\n```json\n{"value":["a"]}\n```', '["b"]', '"c"', 'no idea');
  assert.deepEqual(await ask(model, { prompt: 'letters', output }), { value: ['a'] });
  assert.match(asked[0].messages[0].content, /letters[\s\S]*"type":"array"/);
  assert.deepEqual(await ask(model, { prompt: 'letters', output }), { value: ['b'] });
  assert.deepEqual(await ask(model, { prompt: 'a letter', output: { type: 'object', properties: { value: { type: 'string' } } } }), { value: 'c' });
  await assert.rejects(ask(model, { prompt: 'x', output }), /did not answer with JSON/);
});

test('an app without a model says how to get one', async () => {
  await assert.rejects(createServices(() => undefined).llm({ prompt: 'x' } as never), /Choose a model/);
});

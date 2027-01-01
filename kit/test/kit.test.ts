/** The plugin as an agent meets it: over stdio, from the built files. */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { ROLES } from '../../core/roles.js';
import { examples } from '../src/reference.ts';

const plugin = path.resolve(import.meta.dirname, '../plugin');
const client = new Client({ name: 'test', version: '1' });
const call = async (name: string, args: Record<string, unknown>) => {
  const r: any = await client.callTool({ name, arguments: args });
  return { text: r.content[0].text as string, failed: Boolean(r.isError) };
};
before(() => client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(plugin, 'server/telos-mcp.js')] })));
after(() => client.close());

test('the three tools are offered', async () => {
  assert.deepEqual((await client.listTools()).tools.map((t) => t.name).sort(), ['telos_reference', 'telos_render', 'telos_validate']);
});
test('every example app is valid', async () => {
  for (const [name, source] of Object.entries(examples())) assert.equal((await call('telos_validate', { source })).failed, false, name);
});
test('a mistake is reported with its line and what is on it', async () => {
  const { text, failed } = await call('telos_validate', { source: 'name = ""\n? nme "Name"' });
  assert.ok(failed);
  assert.match(text, /line 2:/);
  assert.match(text, /\? nme "Name"/);
});
test('the reference has every topic, and says so when asked for one it lacks', async () => {
  const topics = (await call('telos_reference', {})).text.split('\n');
  for (const topic of topics) assert.ok((await call('telos_reference', { topic })).text.length > 100, topic);
  assert.ok((await call('telos_reference', { topic: 'toString' })).failed);
});
test('render serves the app, and only what it should', async () => {
  const source = 'n = 1\n#### n';
  const { text } = await call('telos_render', { source, id: 'one', library: 'compare' });
  const url = new URL(/http:\S+/.exec(text)![0]);
  assert.equal(url.pathname, '/compare.html');
  assert.equal((await fetch(url)).status, 200);
  assert.equal(await (await fetch(new URL('/apps/one.telos', url))).text(), source);
  assert.equal((await fetch(new URL('/apps/two.telos', url))).status, 404);
  assert.equal((await fetch(new URL('/%2e%2e/reference.json', url))).status, 404);
  assert.equal((await fetch(new URL('/..%2freference.json', url))).status, 404);
  const spoofed = await new Promise((resolve) => http.get({ host: '127.0.0.1', port: url.port, path: '/apps/one.telos', headers: { host: 'evil.example' } }, (r) => (r.resume(), resolve(r.statusCode))));
  assert.equal(spoofed, 403);
});
test('render refuses what does not compile', async () => {
  assert.ok((await call('telos_render', { source: '!! "Go" nowhere' })).failed);
});
test('the skills hold their references, and the role list is whole', () => {
  const read = (f: string) => fs.readFileSync(path.join(plugin, 'skills', f), 'utf8');
  assert.doesNotMatch(read('telos-write/references/language.md'), /Answer with one plain sentence|\[object|undefined/);
  const roles = read('telos-renderer/references/roles.md');
  for (const role of ROLES) assert.ok(roles.includes(`\`${role}\``), role);
  for (const skill of ['telos-write', 'telos-renderer']) assert.match(read(`${skill}/SKILL.md`), new RegExp(`^---\\nname: ${skill}\\ndescription: `));
});

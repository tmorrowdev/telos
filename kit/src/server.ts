#!/usr/bin/env node
/** telos-mcp: check Telos, look at it, and look up how it is written. */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { Preview } from './preview.ts';
import type { Reference } from './reference.ts';
import { check, type Problem } from './telos.ts';

const here = import.meta.dirname;
const { topics, examples }: Reference = JSON.parse(fs.readFileSync(path.join(here, 'reference.json'), 'utf8'));
const preview = new Preview(path.join(here, 'play'));
const names = [...Object.keys(topics), ...Object.keys(examples).map((e) => `example:${e}`)];

const say = (text: string, isError = false) => ({ content: [{ type: 'text' as const, text }], ...(isError ? { isError } : {}) });
const list = (problems: Problem[]) => ['Not valid yet. Fix each of these and check again:', ...problems.map((p) => `- ${p.message}${p.source ? `\n    ${p.source}` : ''}`)].join('\n');
const source = z.string().min(1).max(200_000).describe('The whole Telos source, not a part of it.');

const server = new McpServer({ name: 'telos', version: '0.3.0' }, { instructions: 'Telos is a language for front ends written by AI. Telos checks each script and runs it itself, so none of it runs as JavaScript. It names no components. Read telos_reference before writing it, run telos_validate on every draft, and fix what it reports before showing the result.' });

server.registerTool('telos_validate', { title: 'Check Telos', description: 'Compile and check a whole Telos source with the real compiler. Reports every problem with its line, or says what the source became: its memory, formulas, actions and roles.', inputSchema: { source }, annotations: { readOnlyHint: true, openWorldHint: false } }, async ({ source }) => {
  const result = check(source);
  if (!result.ok) return say(list(result.problems), true);
  const { title, memory, formulas, actions, roles } = result.summary;
  const row = (label: string, items: string[]) => `${label}: ${items.join(', ') || 'none'}`;
  return say([`Valid: "${title}"`, row('Memory', memory), row('Formulas', formulas), row('Actions', actions), row('Drawn with', roles)].join('\n'));
});

server.registerTool('telos_render', { title: 'Look at Telos', description: 'Check a Telos source and give a local address where it runs, drawn by the library you choose. "compare" shows cre8 and plain HTML side by side with shared actions. Pictures and models are off in the preview; the web APIs Telos allows are on.', inputSchema: { source, library: z.enum(['cre8', 'html', 'compare']).default('cre8'), id: z.string().regex(/^[a-z0-9-]{1,40}$/).default('app').describe('A short name for this app. Rendering the same name again replaces it; the person then reloads the page.') }, annotations: { readOnlyHint: true, openWorldHint: false } }, async ({ source, library, id }) => {
  const result = check(source);
  if (!result.ok) return say(list(result.problems), true);
  return say(`"${result.summary.title}" is running at ${await preview.show(id, source, library)}\nIt works on this computer while this tool is running.`);
});

server.registerTool('telos_reference', { title: 'Look up Telos', description: `How Telos is written, from the guide Telos gives its own model. Topics: ${names.join(', ')}. With no topic it lists them.`, inputSchema: { topic: z.string().optional() }, annotations: { readOnlyHint: true, openWorldHint: false } }, async ({ topic }) => {
  if (!topic) return say(names.join('\n'));
  const text = Object.hasOwn(topics, topic) ? topics[topic] : topic.startsWith('example:') && Object.hasOwn(examples, topic.slice(8)) ? examples[topic.slice(8)] : undefined;
  return text === undefined ? say(`There is no topic "${topic}". Topics: ${names.join(', ')}`, true) : say(text);
});

await server.connect(new StdioServerTransport());

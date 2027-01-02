/** Builds dist/site (the docs) and plugin/ (tools and skills). Fails if anything documented does not compile. */
import { build as bundle } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { build as vite } from 'vite';
import { examples, language, roles } from './src/reference.ts';
import { snippets } from './src/snippets.ts';
import { check } from './src/telos.ts';

const here = import.meta.dirname;
const at = (...p: string[]) => path.join(here, ...p);
const write = (file: string, text: string) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};

// ── everything shown has to compile ───────────────────────────────────────
const page = fs.readFileSync(at('site/index.html'), 'utf8');
const apps = examples();
const shown = snippets(page);
const broken = [...Object.entries(apps), ...shown.map((s) => [`site: ${s.name}`, s.whole] as const)].flatMap(([name, source]) => {
  const result = check(source);
  return result.ok ? [] : result.problems.map((p) => `${name}: ${p.message}`);
});
if (broken.length) throw new Error(`These do not compile:\n${broken.join('\n')}`);

// ── previews ──────────────────────────────────────────────────────────────
await vite({ configFile: at('vite.play.config.ts'), logLevel: 'warn' });

// ── words ─────────────────────────────────────────────────────────────────
const topics = language();
const HEADINGS: Record<string, string> = { values: 'Values, names and functions', marks: 'Marks', charts: 'Charts', place: 'Place', pages: 'Pages', actions: 'Actions', quality: 'What makes it good' };
const reference = ['# Telos language reference', 'Generated from `core/prompt.js`. Do not edit.', ...Object.entries(topics).map(([k, text]) => `## ${HEADINGS[k]}\n\n${text}`)].join('\n\n') + '\n';
const roleList = `# Roles a library draws\n\nGenerated from \`core/roles.js\`. Do not edit.\n\n${roles()}\n`;
write(at('plugin/skills/telos-write/references/language.md'), reference);
write(at('plugin/skills/telos-renderer/references/roles.md'), roleList);

// ── tools ─────────────────────────────────────────────────────────────────
fs.rmSync(at('plugin/server'), { recursive: true, force: true });
await bundle({
  entryPoints: [at('src/server.ts')],
  outfile: at('plugin/server/telos-mcp.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  minify: true,
  logLevel: 'warning',
  banner: { js: "import{createRequire as __r}from'node:module';const require=__r(import.meta.url);" },
});
write(at('plugin/server/package.json'), '{"type":"module"}\n');
write(at('plugin/server/reference.json'), JSON.stringify({ topics: { ...topics, roles: roles() }, examples: apps }));
fs.cpSync(at('dist/play'), at('plugin/server/play'), { recursive: true });

// ── site ──────────────────────────────────────────────────────────────────
fs.rmSync(at('dist/site'), { recursive: true, force: true });
fs.cpSync(at('dist/play'), at('dist/site/play'), { recursive: true });
// SITE_BASE=/telos/ when the host serves the page without a slash at the end of its address.
write(at('dist/site/index.html'), page.replace('src="./page.js"', `src="${process.env.SITE_BASE ?? './'}page.js"`));
fs.copyFileSync(at('site/page.js'), at('dist/site/page.js'));
fs.copyFileSync(at('site/og.png'), at('dist/site/og.png'));
fs.copyFileSync(at('play/pair.js'), at('dist/site/pair.js'));
write(at('dist/site/examples.json'), JSON.stringify(apps));
write(at('dist/site/language.md'), reference);
write(at('dist/site/roles.md'), roleList);
write(
  at('dist/site/llms.txt'),
  `# Telos

> Build front ends with AI, without running its code. An open source language for AI-built screens that keeps you in control.

The model writes a short script. Telos checks it and runs it itself, so nothing the model writes runs as JavaScript. Marks say what each part is for, and your component library draws it. The source is at https://github.com/tmorrowdev/telos.

- [Language reference](language.md): every mark, value, function and action
- [Roles](roles.md): what a component library has to draw
- [Examples](examples.json): complete apps by name
`
);
console.log(`Checked ${Object.keys(apps).length} example apps and ${shown.length} snippets.`);

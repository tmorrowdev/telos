/** The language reference, cut from the guide Telos gives its own model, so the two cannot disagree. */
import fs from 'node:fs';
import path from 'node:path';
import { EXAMPLES } from '../../core/examples.js';
import { systemPrompt } from '../../core/prompt.js';
import { catalog, ROLES } from '../../core/roles.js';

export interface Reference {
  topics: Record<string, string>;
  examples: Record<string, string>;
}

/** Sections of the guide by heading. Its tail says how to answer the build loop, so it is left out. */
export function language(): Record<string, string> {
  const [, ...parts] = systemPrompt().split(/\n## (?=[A-Z][^\n]*\n\n)/);
  const sections = Object.fromEntries(parts.map((p) => [p.slice(0, p.indexOf('\n')), p.slice(p.indexOf('\n')).trim()]));
  const pick = (heading: string) => {
    if (!sections[heading]) throw new Error(`core/prompt.js no longer has a "${heading}" section`);
    return sections[heading];
  };
  return {
    values: pick('Memory and formulas'),
    marks: pick('Marks'),
    charts: pick('Charts'),
    place: pick('Place'),
    pages: pick('Pages'),
    actions: pick('Actions'),
    quality: pick('What makes it good').replace(/\n\nAnswer with one plain sentence[\s\S]*$/, ''),
  };
}

/** The apps the guide teaches with, and the marketplace page the tests use. */
export function examples(): Record<string, string> {
  const makerRow = fs.readFileSync(path.resolve(import.meta.dirname, '../../test/maker-row.telos'), 'utf8');
  return Object.fromEntries(Object.entries({ ...EXAMPLES, 'maker-row': makerRow }).map(([name, source]) => [name, source.trim()]));
}

/** Every role a library draws, with the values it is handed. */
export function roles(): string {
  const { components } = (catalog as any).schema.$defs;
  const line = (name: string) => {
    const at = components[name]?.properties ?? {};
    const props = Object.keys(at.props?.properties ?? {});
    const slots = Object.keys(at.slots?.properties ?? {});
    return `- \`${name}\`${at.children ? ', holds children' : ''}${slots.length ? `, slots: ${slots.join(', ')}` : ''}${props.length ? `. Values: ${props.join(', ')}` : ''}`;
  };
  const pieces = Object.keys(components).filter((n) => n.startsWith('telos-'));
  return [
    '## Roles your library draws',
    '',
    ...ROLES.map(line),
    '',
    '## Page pieces',
    '',
    '`core/pieces.js` draws these, so a library can leave them out or replace any of them.',
    '',
    ...pieces.map(line),
  ].join('\n');
}

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXAMPLES } from '../core/examples.js';
export { catalog } from '../core/roles.js';

export const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** An app in the JSON a Telos source compiles to, written by hand. */
export const example = (name: string) => JSON.parse(fs.readFileSync(path.join(PKG, 'test/json', `${name}.json`), 'utf8').replaceAll('"cre8-', '"ui-'));
export const telos = (name: string): string => EXAMPLES[name as keyof typeof EXAMPLES];
export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

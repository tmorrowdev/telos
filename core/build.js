// @ts-check
/**
 * A request in, a checked program out. The model writes Telos in a fenced block;
 * what the compiler or validator finds wrong goes back to it by line until it is
 * right. It needs nothing of the model but text, so any model will do.
 */

import { systemPrompt } from './prompt.js';
import { withoutThinking } from './services.js';
import { compileTelos } from './telos.js';
import { validateProgram } from './validate.js';

/**
 * @typedef {import('./tools.js').Program & { source: string }} Program
 * @typedef {{
 *   model: import('./services.js').Model,
 *   request: string,
 *   current?: string,
 *   signal?: AbortSignal,
 *   tries?: number,
 *   onSource?: (source: string) => void,
 *   onErrors?: (errors: string[]) => void,
 * }} BuildOptions  current: the source to change; onSource: the source so far, a line at a time
 */

/** @param {BuildOptions} options @returns {Promise<{ program: Program, words: string }>} */
export async function build({ model, request, current, signal, tries = 5, onSource, onErrors }) {
  const content = current ? `Here is the current app:\n\n${current}\n\nChange it like this: ${request}` : request;
  const known = `${request}\n${current ?? ''}`;
  /** @type {import('./services.js').ModelRequest['messages']} */
  const messages = [{ role: 'user', content }];
  /** @type {string[]} */
  let errors = [];

  for (let attempt = 0; attempt < tries; attempt++) {
    let text = '';
    let lines = 0;
    for await (const piece of model({ system: systemPrompt(), messages, signal })) {
      signal?.throwIfAborted();
      text += piece;
      const { source } = written(text);
      const whole = source.lastIndexOf('\n') + 1;
      if (whole > lines) onSource?.(source.slice(0, (lines = whole)));
    }
    signal?.throwIfAborted();

    const { source, words } = written(text);
    const checked = check(source || withoutThinking(text), known);
    if (checked.ok) return { program: checked.program, words: source ? words : '' };
    errors = source ? checked.errors : ['answer with the whole app in one ```telos block'];
    onErrors?.(errors);
    messages.push({ role: 'assistant', content: text || '(nothing)' });
    messages.push({ role: 'user', content: `Fix these and send the whole app again:\n- ${errors.join('\n- ')}` });
  }
  throw new Error(`The model had not written a working app after ${tries} tries. Last problem: ${errors[0]}`);
}

/** The source and the words around it, in an answer that may still be arriving. @param {string} text */
export function written(text) {
  const answer = withoutThinking(text);
  const open = /^[ \t]*```[\w-]*[ \t]*\n/m.exec(answer);
  if (!open) return { source: '', words: answer.trim() };
  const rest = answer.slice(open.index + open[0].length);
  const close = /^[ \t]*```[ \t]*$/m.exec(rest);
  return { source: close ? rest.slice(0, close.index) : rest, words: answer.slice(0, open.index).trim() };
}

/** @param {string} source @param {string} known  what the person gave: the only addresses it may use @returns {{ ok: true, program: Program } | { ok: false, errors: string[] }} */
function check(source, known) {
  const made = [
    ...inventedPictures(source, known).map((url) => `"${url}" is not a picture the person gave you: describe the picture in words instead`),
    ...inventedData(source, known).map((url) => `there is no data at "${url}": write a little sample data in the source, and say so`),
  ];
  if (made.length) return { ok: false, errors: made };
  const compiled = compileTelos(source);
  return /** @type {any} */ (compiled.ok ? validateProgram(compiled.program) : compiled);
}

/** Data addresses the model made up. @param {string} source @param {string} known */
export const inventedData = (source, known) => [...new Set([...source.matchAll(/["'](\/data\/[^"']*)["']/g)].map((m) => m[1]))].filter((url) => !known.includes(url));

/** Picture addresses the model made up. @param {string} source @param {string} known */
export function inventedPictures(source, known) {
  const found = [...source.matchAll(/@+(?:logo)?\s*["'](https:[^"']+|\/[^"']+)["']/g), ...source.matchAll(/["'](https:[^"']+\.(?:png|jpe?g|webp|gif|svg|avif)[^"']*)["']/gi)];
  return [...new Set(found.map((m) => m[1]))].filter((url) => !known.includes(url));
}

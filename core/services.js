// @ts-check
/**
 * What a running app can reach: a model, and the few web APIs in hosts.js. Both
 * are called from the page itself, so a key never passes through a server.
 */

import { httpHostAllowed } from './hosts.js';

/**
 * Any model: messages in, text out, in as many pieces as it likes.
 * @typedef {{ system: string, messages: Array<{ role: 'user' | 'assistant', content: string }>, signal?: AbortSignal }} ModelRequest
 * @typedef {(request: ModelRequest) => AsyncIterable<string>} Model
 */

const MAX_PROMPT = 24_000;
const MAX_ANSWER = 2_000_000;
const SYSTEM =
  'You are one tool inside a small app someone is using right now. Answer only with JSON that matches the schema. Be accurate, specific and concise. If something cannot be known, say so inside the JSON rather than inventing it.';

/** @param {() => Model | undefined} model  asked each time, so the person can change it while an app runs */
export function createServices(model) {
  return {
    /** @param {{ prompt: string, output?: Record<string, unknown> }} request */
    llm: async (request) => {
      const chosen = model();
      if (!chosen) throw new Error('This part of the app asks a model. Choose a model first.');
      return ask(chosen, request);
    },
    http: readJson,
  };
}

/** @param {Model} model @param {{ prompt: string, output?: Record<string, any> }} request @returns {Promise<unknown>} */
export async function ask(model, { prompt, output }) {
  const words = prompt.slice(0, MAX_PROMPT);
  if (!words.trim()) throw new Error('There is nothing to ask yet.');
  const content = output ? `${words}\n\nReply with only JSON matching this JSON Schema, no prose:\n${JSON.stringify(output)}` : words;
  let text = '';
  for await (const piece of model({ system: SYSTEM, messages: [{ role: 'user', content }] })) text += piece;
  const answer = parseLoose(text);
  // Small models often leave out the wrapper and answer with the value alone.
  const only = Object.keys(output?.properties ?? {});
  const wrapped = answer !== null && typeof answer === 'object' && 'value' in answer;
  return only.length === 1 && only[0] === 'value' && !wrapped ? { value: answer } : answer;
}

/** JSON, though there may be words or a fence around it. @param {string} text @returns {any} */
function parseLoose(text) {
  const clean = withoutThinking(text).trim();
  const start = clean.search(/[{[]/);
  const end = Math.max(clean.lastIndexOf('}'), clean.lastIndexOf(']'));
  for (const candidate of [clean, clean.slice(start, end + 1)]) {
    try {
      return JSON.parse(candidate);
    } catch {}
  }
  throw new Error('The model did not answer with JSON. Try again, or choose another model.');
}

/** Some open models write their reasoning into the answer. @param {string} text */
export const withoutThinking = (text) => text.replace(/^\s*<think>[\s\S]*?(?:<\/think>|$)/, '');

/** @param {string} url @returns {Promise<unknown>} */
export async function readJson(url) {
  if (!httpHostAllowed(url)) throw new Error('That address is not one this app may call.');
  const { hostname } = new URL(url);
  const res = await fetch(url, {
    headers: { accept: 'application/json' },
    redirect: 'error', // it could lead off the list
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(10_000),
  }).catch((error) => {
    throw new Error(error.name === 'TimeoutError' ? `${hostname} took too long to answer.` : `${hostname} could not be reached.`);
  });
  if (!res.ok) throw new Error(`${hostname} answered ${res.status}.`);
  const text = await res.text();
  if (text.length > MAX_ANSWER) throw new Error('The answer was too large.');
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${hostname} did not answer with JSON.`);
  }
}

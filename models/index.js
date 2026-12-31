// @ts-check
/**
 * The services the playground offers. To bring your own, add an entry: `create`
 * returns a Model (core/services.js), which is any function from messages to text.
 */

import { anthropic } from './anthropic.js';
import { compatible } from './compatible.js';

/**
 * @typedef {{ provider: string, url: string, key: string, model: string }} Choice
 * @typedef {{ label: string, url: string, model: string, key: 'sign-in' | 'needed' | 'optional', anyUrl?: boolean, headers?: (key: string) => Record<string, string>, create: (choice: Choice) => import('../core/services.js').Model }} Provider
 */

/** @type {Record<string, Provider>} */
export const PROVIDERS = {
  openrouter: { label: 'OpenRouter', url: 'https://openrouter.ai/api/v1', model: 'anthropic/claude-sonnet-5.6', key: 'sign-in', create: compatible },
  anthropic: {
    label: 'Anthropic API key',
    url: 'https://api.anthropic.com/v1',
    model: 'claude-sonnet-5-6',
    key: 'needed',
    headers: (key) => ({ 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }),
    create: anthropic,
  },
  openai: { label: 'OpenAI API key', url: 'https://api.openai.com/v1', model: '', key: 'needed', create: compatible },
  other: { label: 'On this machine, or another service', url: 'http://localhost:11434/v1', model: '', key: 'optional', anyUrl: true, create: compatible },
};

/** The names of the models a service has. @param {Choice} choice @returns {Promise<string[]>} */
export async function listModels({ provider, url, key }) {
  const { headers = (/** @type {string} */ k) => (k ? { authorization: `Bearer ${k}` } : {}) } = PROVIDERS[provider];
  const res = await fetch(`${url.replace(/\/+$/, '')}/models`, { headers: /** @type {Record<string, string>} */ (headers(key)), signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}.`);
  return (await res.json()).data.map((/** @type {{ id: string }} */ m) => m.id).sort();
}

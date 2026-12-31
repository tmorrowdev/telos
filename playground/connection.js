// @ts-check
import { PROVIDERS } from '../models/index.js';

/** @typedef {import('./sign-in.js').Store} Store */
const CHOICES = 'telos-connection';

/**
 * Which model to use. Keys are kept in the tab, one for each service, and gone
 * when it closes; everything else is remembered.
 * @param {Store} tab @param {Store} disk
 */
export function createConnection(tab, disk) {
  /** @type {{ provider?: string, services?: Record<string, { url?: string, model?: string }> }} */
  let saved = {};
  try {
    saved = JSON.parse(disk.getItem(CHOICES) ?? '{}');
  } catch {}
  let provider = saved.provider && Object.hasOwn(PROVIDERS, saved.provider) ? saved.provider : 'openrouter';
  const services = saved.services ?? {};
  const keyName = () => `telos-key-${provider}`;

  const get = () => {
    const { url, model } = { ...PROVIDERS[provider], ...services[provider] };
    return { provider, url: PROVIDERS[provider].anyUrl ? url : PROVIDERS[provider].url, model, key: tab.getItem(keyName()) ?? '' };
  };
  return {
    get,
    /** @param {Partial<import('../models/index.js').Choice>} change */
    set(change) {
      if (change.provider) provider = change.provider;
      // A key belongs to the address it was given for.
      if (change.url !== undefined && change.url !== get().url) tab.removeItem(keyName());
      const { url, model } = { ...get(), ...change };
      services[provider] = { url, model };
      if (change.key) tab.setItem(keyName(), change.key);
      else if (change.key === '') tab.removeItem(keyName());
      disk.setItem(CHOICES, JSON.stringify({ provider, services }));
    },
    /** The model to ask, or undefined while something is missing. */
    model() {
      const choice = get();
      const service = PROVIDERS[provider];
      return choice.model && choice.url && (choice.key || service.key === 'optional') ? service.create(choice) : undefined;
    },
  };
}

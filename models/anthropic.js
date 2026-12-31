// @ts-check
import { DECLINED, OUT_OF_ROOM, events } from './stream.js';

/**
 * Claude, with the person's own API key.
 * @param {{ key: string, model: string, url?: string }} options
 * @returns {import('../core/services.js').Model}
 */
export function anthropic({ key, model, url = 'https://api.anthropic.com/v1' }) {
  return async function* ({ system, messages, signal }) {
    const headers = { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' };
    const body = { model, max_tokens: 32000, stream: true, cache_control: { type: 'ephemeral' }, system, messages };
    for await (const event of events(`${url}/messages`, { headers, body, signal })) {
      if (event.delta?.type === 'text_delta') yield event.delta.text;
      if (event.delta?.stop_reason === 'max_tokens') throw new Error(OUT_OF_ROOM);
      if (event.delta?.stop_reason === 'refusal') throw new Error(DECLINED);
    }
  };
}

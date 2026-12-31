// @ts-check
import { DECLINED, OUT_OF_ROOM, events } from './stream.js';

/**
 * Any service that speaks OpenAI's chat completions: OpenRouter, OpenAI, Ollama,
 * LM Studio, vLLM, a LiteLLM gateway.
 * @param {{ url: string, key?: string, model: string }} options  url ends in /v1
 * @returns {import('../core/services.js').Model}
 */
export function compatible({ url, key, model }) {
  return async function* ({ system, messages, signal }) {
    const body = { model, stream: true, messages: [{ role: 'system', content: system }, ...messages] };
    for await (const event of events(`${url.replace(/\/+$/, '')}/chat/completions`, { headers: key ? { authorization: `Bearer ${key}` } : {}, body, signal })) {
      const choice = event.choices?.[0];
      if (choice?.delta?.content) yield choice.delta.content;
      if (choice?.finish_reason === 'length') throw new Error(OUT_OF_ROOM);
      if (choice?.finish_reason === 'content_filter') throw new Error(DECLINED);
    }
  };
}

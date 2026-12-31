// @ts-check
/** Posts a request and yields each event of the answer. @param {string} url @param {{ headers: Record<string, string>, body: unknown, signal?: AbortSignal }} request @returns {AsyncGenerator<any>} */
export async function* events(url, { headers, body, signal }) {
  const { host } = new URL(url);
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal }).catch((error) => {
    if (signal?.aborted) throw error;
    throw new Error(`${host} could not be reached. If it runs on this machine, check that it is on and lets this page call it.`);
  });
  if (!res.ok) {
    const text = await res.text();
    let why = text.slice(0, 300);
    try {
      why = JSON.parse(text).error.message ?? why;
    } catch {}
    throw new Error(`${host} answered ${res.status}${why ? `: ${why}` : ''}`);
  }
  if (!res.body) return;
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      const lines = (rest + (done ? '\n' : value)).split(/\r?\n/);
      rest = lines.pop() ?? '';
      for (const line of lines) {
        const data = /^data: ?(.*)/.exec(line)?.[1];
        if (data === '[DONE]') return;
        if (!data) continue;
        const event = JSON.parse(data);
        if (event.error) throw new Error(`${host}: ${event.error.message ?? 'the answer broke off'}`);
        yield event;
      }
      if (done) return;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export const OUT_OF_ROOM = 'The model ran out of room before it finished. Ask for something smaller, or choose another model.';
export const DECLINED = 'The model declined this one.';

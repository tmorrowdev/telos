// Keeps framed views on one source. What a person does in one is repeated in
// the others as the same handler and value, and their states are compared.

/** New items get random ids, which differ by design. */
const comparable = (state) => JSON.stringify(state, (_, v) => (typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(v) ? 'id' : v));

/** @param {HTMLIFrameElement[]} frames @param {{ onErrors(errors: string[]): void, onSame?(same: boolean, actions: number): void, onProblem?(message: string): void }} on */
export function pair(frames, on) {
  const ready = new Set();
  const states = new Map();
  let source = '';
  let actions = 0;
  let settling;
  const send = (frame, telos, detail) => frame.contentWindow.postMessage({ telos, detail }, '*');
  const all = (telos) => {
    for (const frame of frames) if (ready.has(frame)) send(frame, telos, source);
  };
  addEventListener('message', ({ source: from, data }) => {
    const frame = frames.find((f) => f.contentWindow === from);
    if (!frame || !data?.telos) return;
    const { telos, detail } = data;
    if (telos === 'ready') {
      ready.add(frame);
      states.clear();
      actions = 0;
      if (source) all('load');
    } else if (telos === 'checked') on.onErrors(detail.errors);
    else if (telos === 'error') on.onProblem?.(detail);
    else if (telos === 'handle') {
      actions += 1;
      for (const other of frames) if (other !== frame && ready.has(other)) send(other, 'repeat', detail);
    } else if (telos === 'state') {
      states.set(frame, comparable(detail));
      clearTimeout(settling);
      settling = setTimeout(() => states.size === frames.length && on.onSame?.(new Set(states.values()).size === 1, actions), 120);
    }
  });
  return {
    load(text) {
      source = text;
      actions = 0;
      states.clear();
      all('load');
    },
    edit(text) {
      source = text;
      all('edit');
    },
    /** Draw one pane with another library. */
    use(frame, library, base = './') {
      ready.delete(frame);
      states.delete(frame);
      frame.src = `${base}${library}.html`;
    },
  };
}

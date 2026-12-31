// One Telos app drawn by one library, with the repo's own compiler and
// renderer. A page that frames it sends the source and hears what happens; on
// its own it opens the app named after the # in its address.

import '../../core/theme.css';
import '../../core/pieces.css';
import { setPictureSource } from '../../core/pieces.js';
import { ProgramRuntime } from '../../core/runtime.js';
import { readJson } from '../../core/services.js';
import { compileTelos } from '../../core/telos.js';
import { validateProgram } from '../../core/validate.js';
import { LIBRARIES } from '../../playground/libraries.js';

const { library } = document.documentElement.dataset;
const framed = window.parent !== window;
const tell = (type, detail) => framed && window.parent.postMessage({ telos: type, detail }, '*');
const problem = document.getElementById('problem');
const show = (messages) => {
  problem.hidden = framed || !messages.length;
  problem.textContent = messages.join(' ');
};

setPictureSource(async () => {
  throw new Error('Pictures are not made in this preview.');
});

const root = document.getElementById('surface');
root.dataset.library = library;
let repeating = false;
const runtime = new ProgramRuntime({
  root,
  library: await LIBRARIES[library].load(),
  services: {
    llm: async () => {
      throw new Error('There is no model behind this preview.');
    },
    http: readJson,
  },
  download: (file, text) => {
    if (repeating) return;
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: file });
    a.click();
    URL.revokeObjectURL(a.href);
  },
  onHandle: (handler, value) => repeating || tell('handle', { handler, value }),
  onState: (state) => tell('state', JSON.parse(JSON.stringify(state))),
  onError: (message) => (show([message]), tell('error', message)),
});

function run(source, keep) {
  const compiled = compileTelos(source);
  const checked = compiled.ok ? validateProgram(compiled.program) : compiled;
  show(checked.ok ? [] : checked.errors);
  if (checked.ok) keep ? runtime.edit(checked.program) : runtime.load(checked.program);
  tell('checked', { errors: checked.ok ? [] : checked.errors });
}

addEventListener('message', ({ source, data }) => {
  if (source !== window.parent || !data?.telos) return;
  if (data.telos === 'load') run(data.detail, false);
  if (data.telos === 'edit') run(data.detail, true);
  if (data.telos === 'repeat') {
    repeating = true;
    try {
      runtime.handle(data.detail.handler, data.detail.value);
    } finally {
      repeating = false;
    }
  }
});

if (framed) tell('ready');
else if (/^#[\w-]+$/.test(location.hash)) {
  const res = await fetch(`./apps/${location.hash.slice(1)}.telos`);
  if (res.ok) run(await res.text(), false);
  else show(['This app is no longer in the preview. Render it again.']);
}

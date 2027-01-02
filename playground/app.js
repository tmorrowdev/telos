// @ts-check
// The page: asks a model for an app, draws it as it is written, and runs it.

import { build } from '../core/build.js';
import '../core/pieces.js';
import { pictureAllowed } from '../core/hosts.js';
import { ProgramRuntime } from '../core/runtime.js';
import { createServices } from '../core/services.js';
import { compilePartial, compileTelos } from '../core/telos.js';
import { validateProgram } from '../core/validate.js';
import { listModels, PROVIDERS } from '../models/index.js';
import { createConnection } from './connection.js';
import { LIBRARIES } from './libraries.js';
import { finishSignIn, startSignIn } from './sign-in.js';

const $ = (/** @type {string} */ id) => /** @type {any} */ (document.getElementById(id));
const option = (/** @type {string} */ value, label = value) => new Option(label, value);
const say = (/** @type {string} */ text) => {
  $('notice').textContent = text;
  $('notice').hidden = !text;
};

// ── the running app ───────────────────────────────────────────────────────

const connection = createConnection(sessionStorage, localStorage);
/** Addresses the person wrote. A picture may load from one exactly as written, so nothing can be added to it. @type {Set<string>} */
const given = new Set();
const note = (/** @type {string} */ text, before = '') => {
  for (const [address] of text.matchAll(/(?:https:\/\/|\/)[^\s"'<>]*[^\s"'<>.,;:!?)]/g)) if (!before.includes(address)) given.add(address);
};
const runtime = new ProgramRuntime({
  root: $('surface'),
  library: await LIBRARIES.html.load(),
  services: createServices(() => connection.model()),
  download: save,
  pictures: (address) => given.has(address) || pictureAllowed(address),
  onError: say,
});
$('surface').dataset.library = 'html';

/** @param {string} source */
function compile(source) {
  const compiled = compileTelos(source);
  return compiled.ok ? validateProgram(compiled.program) : compiled;
}

/** The source as it last was, to tell what the person adds to it. */
let written = '';

/** @param {string} source  empty when there is no app */
function show(source) {
  if ($('source').value !== source) $('source').value = source;
  written = source;
  $('errors').textContent = '';
  $('reset').hidden = $('download').hidden = !source;
  $('request-label').textContent = source ? 'What should change?' : 'What do you need?';
  $('request').placeholder = source ? 'Add a due date to each item' : 'A packing list for a beach weekend, with a weather check';
  $('build').textContent = source ? 'Change it' : 'Build it';
}

$('source').addEventListener('input', () => {
  const source = $('source').value;
  note(source, written);
  written = source;
  const result = compile(source);
  if (result.ok) {
    runtime.edit(result.program);
    show(source);
  } else {
    runtime.hold();
    $('errors').textContent = result.errors.join('\n');
  }
});

/** @param {string} name @param {string} text */
function save(name, text) {
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text])), download: name });
  link.click();
  URL.revokeObjectURL(link.href);
}
$('download').addEventListener('click', () => save('app.telos', $('source').value));

// ── asking for one ────────────────────────────────────────────────────────

function needModel() {
  $('connection').open = true;
  say('Choose a model first: sign in, or give a key and a model name.');
}

/** The build under way. @type {AbortController | undefined} */
let run;

/** @param {string} text @param {string} [state] */
function step(text, state = 'done') {
  const line = document.createElement('li');
  Object.assign(line, { textContent: text }).dataset.state = state;
  $('activity').append(line);
  return line;
}

$('ask').addEventListener('submit', async (/** @type {Event} */ event) => {
  event.preventDefault();
  const request = $('request').value.trim();
  if (!request || run) return;
  const model = connection.model();
  if (!model) return needModel();
  say('');
  note(request);
  $('activity').replaceChildren();
  const current = runtime.program ? $('source').value : undefined;
  const mine = (run = new AbortController());
  busy(true);
  let line = step('Asking the model');
  try {
    const { program, words } = await build({
      model,
      request,
      current,
      signal: mine.signal,
      onSource: (source) => {
        line.textContent = `Writing (${source.trimEnd().split('\n').length} lines)`;
        if (current) return;
        $('source').value = written = source;
        const partial = compilePartial(source);
        if (partial && validateProgram(partial).ok) runtime.preview(/** @type {any} */ (partial));
      },
      onErrors: (errors) => {
        line.textContent = `Found ${errors.length === 1 ? 'a problem' : `${errors.length} problems`}, asking for a fix`;
        line.dataset.state = 'wrong';
        line = step('Asking again');
      },
    });
    if (run !== mine) return;
    line.textContent = words || 'Done';
    runtime.load(program);
    show(program.source);
    $('request').value = '';
  } catch (error) {
    if (run !== mine) return;
    line.remove();
    say(/** @type {Error} */ (error).message);
    if (!current) clear();
  } finally {
    if (run === mine) stop();
  }
});

/** @param {boolean} on */
function busy(on) {
  $('build').disabled = on;
  $('surface').toggleAttribute('data-busy', on);
  if (on) $('reset').hidden = false;
}
function stop() {
  run?.abort();
  run = undefined;
  busy(false);
}
function clear() {
  runtime.stop();
  runtime.program = null;
  $('surface').replaceChildren();
  show('');
}
$('reset').addEventListener('click', () => {
  stop();
  clear();
  say('');
  $('activity').replaceChildren();
});

/** Requests, not apps: each is written anew every time. */
const IDEAS = ['Split a restaurant bill between friends', 'A reading list with ratings and notes', 'Compare the weather in two cities', 'Quiz me on a topic I choose', 'A landing page for a neighbourhood bike shop'];
for (const idea of IDEAS) {
  const button = Object.assign(document.createElement('button'), { type: 'button', textContent: idea });
  button.addEventListener('click', () => {
    if (!connection.model()) return needModel();
    stop();
    clear();
    $('request').value = idea;
    $('ask').requestSubmit();
  });
  $('ideas').append(button);
}

// ── the UI library ────────────────────────────────────────────────────────

$('library').append(...Object.entries(LIBRARIES).map(([name, { label }]) => option(name, label)));
$('library').addEventListener('change', async () => {
  const name = $('library').value;
  try {
    const library = await LIBRARIES[name].load();
    if ($('library').value !== name) return;
    $('surface').dataset.library = name;
    runtime.use(library);
  } catch (error) {
    say(`That library could not be loaded: ${/** @type {Error} */ (error).message}`);
  }
});

// ── the model ─────────────────────────────────────────────────────────────

$('provider').append(...Object.entries(PROVIDERS).map(([name, { label }]) => option(name, label)));

function showConnection() {
  const choice = connection.get();
  const service = PROVIDERS[choice.provider];
  $('provider').value = choice.provider;
  $('sign-in').hidden = service.key !== 'sign-in';
  $('sign-in').textContent = choice.key ? 'Sign out' : 'Sign in with OpenRouter';
  $('key-field').hidden = service.key === 'sign-in';
  $('url-field').hidden = !service.anyUrl;
  $('url').value = choice.url;
  $('key').value = choice.key;
  $('model').value = choice.model;
  $('connected').textContent = connection.model() ? choice.model : 'none yet';
  void suggest(choice, service);
}

/** @param {import('../models/index.js').Choice} choice @param {import('../models/index.js').Provider} service */
async function suggest(choice, service) {
  $('models').replaceChildren();
  if (service.key === 'needed' && !choice.key) return;
  const names = await listModels(choice).catch(() => []);
  const now = connection.get();
  if (now.provider === choice.provider && now.url === choice.url) $('models').replaceChildren(...names.map((name) => option(name)));
}

for (const field of ['provider', 'url', 'key', 'model']) {
  $(field).addEventListener('change', () => {
    connection.set({ [field]: $(field).value.trim() });
    showConnection();
  });
}
$('sign-in').addEventListener('click', async () => {
  if (!connection.get().key) return location.assign(await startSignIn(location.origin + location.pathname, sessionStorage));
  connection.set({ key: '' });
  showConnection();
});

try {
  const key = await finishSignIn(location.search, sessionStorage);
  if (key) connection.set({ provider: 'openrouter', key });
} catch (error) {
  say(/** @type {Error} */ (error).message);
}
if (location.search) history.replaceState(null, '', location.pathname);
$('connection').open = !connection.model();
showConnection();

// The docs page: the playground, "Try it" on each snippet, and copy buttons.
import { pair } from './pair.js';

/** Addresses are taken from this file, so the page works at /telos as well as /telos/. */
const here = (file) => new URL(file, import.meta.url).href;
const $ = (id) => document.getElementById(id);
const editor = $('source');
const panes = [$('pane-a'), $('pane-b')];
const pickers = [$('lib-a'), $('lib-b')];
const problems = $('problems');
const same = $('same');

const both = pair(panes, {
  onErrors(errors) {
    problems.dataset.bad = String(errors.length > 0);
    problems.textContent = errors.length ? errors.join('\n') : 'Compiles';
  },
  onSame: (yes, n) => (same.textContent = `${yes ? 'Both sides hold the same state' : 'The two sides differ'} after ${n} ${n === 1 ? 'action' : 'actions'}.`),
  onProblem: (message) => (same.textContent = message),
});
pickers.forEach((picker, i) => {
  const draw = () => both.use(panes[i], picker.value, here('./play/'));
  picker.addEventListener('change', draw);
  draw();
});

let typing;
const load = (text) => {
  editor.value = text;
  both.load(text);
};
editor.addEventListener('input', () => {
  clearTimeout(typing);
  typing = setTimeout(() => both.edit(editor.value), 250);
});

const NOTES = {
  'study-buddy': 'This one asks a model, which is off on this page.',
  'trip-agent': 'Its chat asks a model, which is off on this page.',
  'coffee-bar': 'Pictures are not made on this page.',
  'maker-row': 'Pictures are not made on this page.',
};
// Claude's artifact viewer blocks requests to other sites. An ordinary host does not.
if (self.claude) NOTES.weather = 'This one calls a web API, which is blocked in this viewer.';
const examples =await (await fetch(here('./examples.json'))).json();
const menu = $('example');
menu.replaceChildren(...Object.keys(examples).map((name) => new Option(name[0].toUpperCase() + name.slice(1).replaceAll('-', ' '), name)));
menu.value = 'todo-list';
const pick = () => {
  $('about').textContent = NOTES[menu.value] ?? '';
  load(examples[menu.value]);
};
menu.addEventListener('change', pick);

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const MARKS = /(^|\n| {2,}|> )( *)(@logo|@+|={3,}|#+[+!\-?]?|\?+|!+[?\-]?|\*+|\^+|(?:&amp;)+(?:web|flow)?|(?:xychart|pie|radar|quadrantChart|sankey|table)(?= ))(?=\s)/g;
for (const pre of document.querySelectorAll('pre[data-telos]')) {
  const whole = [pre.dataset.setup, pre.textContent].filter(Boolean).join('\n');
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'try', textContent: 'Try it' });
  button.addEventListener('click', () => {
    $('about').textContent = pre.dataset.setup ? 'The first lines define the names the example uses.' : '';
    menu.selectedIndex = -1;
    load(whole);
    $('play').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  pre.after(button);
  pre.innerHTML = pre.textContent.split(/("[^"]*")/).map((s, i) => (i % 2 ? `<i>${escape(s)}</i>` : escape(s).replace(MARKS, '$1$2<b>$3</b>'))).join('');
}
for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const was = button.textContent;
    try {
      await navigator.clipboard.writeText(await (await fetch(here(button.dataset.copy))).text());
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Copying is blocked here';
    }
    setTimeout(() => (button.textContent = was), 2000);
  });
}

for (const part of document.querySelectorAll('details[data-read]')) {
  part.addEventListener('toggle', async () => (part.querySelector('pre').textContent = await (await fetch(here(part.dataset.read))).text()), { once: true });
}

// Keep what was typed when the page is replaced by a newer version.
const hot = self.claude?.hot;
hot?.snapshot?.(() => ({ source: editor.value, libs: pickers.map((p) => p.value) }));
const start = (kept) => {
  pickers.forEach((p, i) => {
    if (!kept?.libs?.[i] || kept.libs[i] === p.value) return;
    p.value = kept.libs[i];
    p.dispatchEvent(new Event('change'));
  });
  if (kept?.source) load(kept.source);
  else pick();
};
if (hot?.ready) hot.ready(start);
else start(hot?.data);

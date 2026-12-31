/** Named drawings: the word decides the form in every library, and mistakes are explained by line. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { evaluate } from '../core/expr.js';
import { compilePartial, compileTelos } from '../core/telos.js';
import { expand } from '../core/template.js';
import { applyDerived } from '../core/tools.js';
import { validateProgram } from '../core/validate.js';
import { cre8Library } from '../libraries/cre8.js';
import { html } from '../libraries/html.js';
import { catalog, clone, telos } from './helpers.ts';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
Object.assign(globalThis, { document: dom.window.document, window: dom.window, ResizeObserver: class { observe() {} disconnect() {} } });
const { drawChart, limits } = await import('../core/charts.js' as string);

const DATA = `sales = [{ month: "Jan", total: 5, goal: 6 }, { month: "Feb", total: 9, goal: 6 }]
`;
const find = (node: any, name: string): any => (!node || typeof node !== 'object' ? undefined : node.component === name ? node : Object.values(node).map((v) => find(v, name)).find(Boolean));
/** What a source puts on the page to begin with. */
const page = (source: string): any => {
  const result: any = compileTelos(source);
  assert.ok(result.ok, result.errors?.join('\n'));
  const checked: any = validateProgram(result.program, catalog);
  assert.ok(checked.ok, checked.errors?.join('\n'));
  const state = clone(result.program.state);
  applyDerived(result.program, state);
  return expand(result.program.ui, { state });
};
const chart = (source: string) => find(page(DATA + source), 'ui-chart')?.props;
const errors = (source: string): string => {
  const result: any = compileTelos(DATA + source);
  if (!result.ok) return result.errors.join('\n');
  const checked: any = validateProgram(result.program, catalog);
  return checked.ok ? '' : checked.errors.join('\n');
};

test('the word decides: the same list as a table, a line and bars', () => {
  assert.deepEqual(find(page(`${DATA}table sales "All"`), 'ui-table').props.columns.map((c: any) => c.key), ['month', 'total', 'goal']);
  assert.equal(chart('xychart\n  x-axis sales.month\n  line sales.total').type, 'line');
  assert.equal(chart('xychart\n  x-axis sales.month\n  bar sales.total').type, 'bar');
});

test('# with by is a line at every size', () => {
  assert.deepEqual(['#', '##', '###', '####'].map((m) => chart(`${m} sales.total by sales.month`).type), ['line', 'line', 'line', 'line']);
});

test('xychart: titles, range, bars with a line over them, and on its side', () => {
  const both = chart('xychart "Revenue"\n  x-axis "Month" sales.month\n  y-axis "USD" 0 --> 12\n  bar "Actual" sales.total\n  line sales.goal');
  assert.equal(both['aria-label'], 'Revenue');
  assert.deepEqual(both.data.labels, ['Jan', 'Feb']);
  assert.deepEqual(both.data.datasets.map((d: any) => [d.label, d.type, d.data]), [['Actual', undefined, [5, 9]], ['Goal', 'line', [6, 6]]]);
  const { x, y } = both.options.scales;
  assert.deepEqual([x.title.text, y.title.text, y.min, y.max], ['Month', 'USD', 0, 12]);
  const side = chart('xychart-beta horizontal\n  title "T"\n  x-axis sales.month\n  y-axis "USD"\n  bar [1, 2]');
  assert.deepEqual([side.options.indexAxis, side.options.scales.x.title.text], ['y', 'USD']);
});

test('pie takes lists or a line for each slice, and leaves out what is not more than nothing', () => {
  assert.deepEqual(chart('pie showData "Split"\n  sales.month : sales.total').data.labels, ['Jan: 5', 'Feb: 9']);
  const written = chart('rent = 3\npie\n  "Rent" : rent\n  "Food" : 2\n  "None" : 0\n  "Refund" : -4');
  assert.deepEqual([written.data.labels, written.data.datasets[0].data], [['Rent', 'Food'], [3, 2]]);
});

test('radar, quadrantChart and sankey', () => {
  const radar = chart('radar\n  axis "Speed", "Power", "Reach"\n  curve "Ann" [1, 2, 3]\n  max 5');
  assert.deepEqual([radar.type, radar.data.labels, radar.data.datasets[0].label, radar.options.scales.r.max], ['radar', ['Speed', 'Power', 'Reach'], 'Ann', 5]);
  const { props } = find(page('ideas = [{ name: "A", effort: 2, value: 9 }]\nquadrantChart "First"\n  x-axis "Low" --> "High"\n  quadrant-2 "Do now"\n  ideas.name : [map(ideas, effort / 10), map(ideas, value / 10)]\n  "B" : [0.5, 1]'), 'telos-chart');
  assert.equal(props.form, 'quadrant');
  assert.deepEqual(props.data, { points: [{ label: 'A', x: 0.2, y: 0.9 }, { label: 'B', x: 0.5, y: 1 }], corners: ['', 'Do now', '', ''], x: ['Low', 'High'], y: ['', ''] });
  const flow = find(page('sankey "Visits"\n  "Home", "Shop", 5\n  "Shop", "Paid", 2'), 'telos-links').props;
  assert.deepEqual([flow.form, flow.links], ['flow', [{ from: 'Home', to: 'Shop', amount: 5 }, { from: 'Shop', to: 'Paid', amount: 2 }]]);
});

test('a chart follows what the person changes', () => {
  const { program }: any = compileTelos(`${DATA}goal = 1\n? goal in 1..9\nxychart\n  x-axis sales.month\n  bar map(sales, total * outerGoal)\nouterGoal = goal + 0`);
  const { data } = find(program.ui, 'ui-chart').props;
  const at = (goal: number) => {
    const state = { ...clone(program.state), goal };
    applyDerived(program, state);
    return (evaluate(data, { state }) as any).datasets[0].data;
  };
  assert.deepEqual([at(1), at(3)], [[5, 9], [15, 27]]);
});

test('mistakes are explained by line instead of drawing something else', () => {
  assert.match(errors('gantt "Plan"\n  "a" : 1'), /line 2:1: Telos does not draw "gantt": use xychart, pie/);
  assert.match(errors('xychart "R"\n  x-axis sales.month'), /line 2:1: xychart needs an x-axis line, and a bar or line line/);
  assert.match(errors('xychart "R"\n  x-axis sales.month\n  area sales.total'), /line 4:3: "area" is not part of xychart: it takes x-axis/);
  assert.match(errors('xychart "R"\n  x-axis sales.month\n  bar sales'), /line 4:3: bar takes a list of numbers.*Say which field/);
  assert.match(errors('xychart "R"\n  x-axis sales.month\n  bar sales.month'), /line 4:3: bar takes a list of numbers/);
  assert.match(errors('xychart "R"\n  x-axis 0 --> 5\n  bar sales.total'), /line 3:12: x-axis takes a list of labels/);
  assert.match(errors('xychart "R"\n  x-axis sales.month\n  x-axis sales.month\n  bar sales.total'), /line 4:3: xychart takes one x-axis/);
  assert.match(errors('pie Sales by month\n  "a" : 1'), /line 2:5: .*a title goes in quotes/);
  assert.match(errors('pie "P"\n  sales.month : 4'), /line 3:3: one side is a list/);
  assert.match(errors('pie "P"\n  sales.total : sales.month'), /line 3:3: the amount has to be a number/);
  assert.match(errors('quadrantChart "Q"\n  "A" : [7, 2]'), /"A" is at \[7, 2\], but positions run from 0 to 1/);
  assert.match(errors('quadrantChart "Q"\n  "A" : 0.5'), /line 3:3: a point is a label and two positions/);
  assert.match(errors('n = 3\ntable n'), /line 3:1: a table needs a list whose items have fields/);
});

test('the words stay usable as names, and a chart draws while it is still being written', () => {
  page('pie = 3\nline = [1]\ntable = "x"\nbar = 2\n## pie\ntable == "x" -> "yes"\n* line\n  ## item\n# bar');
  page(`${DATA}yes -> pie "P"\n  sales.month : sales.total\n[ pie "Q"\n    "a" : 1 ]   [\n  "beside"\n]`);
  const source = telos('shop-sales');
  for (let i = source.indexOf('xychart'); i < source.indexOf('  else'); i++) if (source[i] === '\n') assert.ok(compilePartial(source.slice(0, i + 1)), source.slice(0, i + 1).split('\n').at(-2));
});

test('every library draws the form that was asked for', () => {
  const node = find(page(`${DATA}xychart\n  x-axis sales.month\n  bar sales.total`), 'ui-chart');
  const side = find(page(`${DATA}xychart horizontal\n  x-axis sales.month\n  bar sales.total`), 'ui-chart');
  const drawn = (library: any, n: any) => library.draw(n);
  assert.deepEqual([drawn(cre8Library, node).component, drawn(cre8Library, node).props.type], ['cre8-chart', 'bar']);
  for (const [library, n] of [[html, node], [html, side], [cre8Library, side]] as const) assert.deepEqual([drawn(library, n).component, drawn(library, n).props.form], ['telos-chart', 'bar']);
});

test('limits start at zero, end on a round number, and give way to what the source says', () => {
  assert.deepEqual(limits([3, 97]), [0, 100]);
  assert.deepEqual(limits([-4, 4]), [-4, 4]);
  assert.deepEqual(limits([3, 97], { min: 50, max: 90 }), [50, 90]);
  assert.deepEqual(limits([]), [0, 1]);
});

test('the drawing: marks, key, words for a screen reader, arrow keys and points off the edge', () => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = host.attachShadow({ mode: 'open' });
  const view = drawChart(root);
  const data = { labels: ['Jan', 'Feb', 'Mar'], datasets: [{ label: 'Sales', data: [3, null, -2] }, { label: 'Goal', type: 'line', data: [4, 4, 4] }] };
  const count = (s: string) => root.querySelectorAll(s).length;
  for (const options of [{}, { indexAxis: 'y' }]) {
    view.update({ form: 'bar', height: 300, label: 'Revenue', data, options });
    assert.deepEqual([[...root.querySelectorAll('.bar')].filter((b) => b.getAttribute('d')).length, count('.series'), count('.key li')], [2, 1, 2]);
  }
  const svg = root.querySelector('svg')!;
  assert.equal(svg.getAttribute('aria-label'), 'Revenue');
  assert.equal(count('.table tbody tr'), 3);
  svg.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowRight' }));
  svg.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowRight' }));
  assert.equal(root.querySelector('.tip')!.textContent, 'FebSales: No valueGoal: 4');
  view.update({ form: 'pie', height: 300, data: { labels: ['a', 'b'], datasets: [{ label: 'Amount', data: [1, 3] }] } });
  assert.deepEqual([count('.slice'), count('.bar'), root.querySelector('.strong')!.textContent], [2, 0, '25%']);
  view.update({ form: 'radar', height: 300, data: { labels: ['a', 'b', 'c'], datasets: [{ label: 'x', data: [1, 2, 3] }] } });
  assert.equal(count('.dot'), 3);
  view.update({ form: 'quadrant', height: 300, data: { points: [{ label: 'in', x: 0.2, y: 1 }, { label: 'out', x: 4, y: 0 }] } });
  assert.deepEqual([count('.point'), root.querySelector('.note')!.textContent], [1, '1 point is not shown: positions run from 0 to 1.']);
  view.update({ form: 'line', height: 300, data: { labels: [], datasets: [] } });
  assert.doesNotMatch(root.innerHTML, /NaN|undefined/);
  view.close();
});

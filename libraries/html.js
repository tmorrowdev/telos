// @ts-check
// The browser's own elements, styled by html.css.

import { defineLibrary } from '../core/library.js';
import { registerCatalog } from '../core/render/registry.js';
import { catalog as roles } from '../core/roles.js';

/** @typedef {import('../core/library.js').Node} Node */
/** @typedef {import('../core/library.js').Draw} Draw */

const TAGS = ['div', 'section', 'header', 'footer', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'span', 'hr', 'button', 'a', 'label', 'input', 'select', 'option', 'fieldset', 'legend', 'progress', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'ul', 'li'];
const attribute = { type: ['string', 'number', 'boolean'] };
const property = { 'x-kind': 'property' };
const PROPS = {
  ...Object.fromEntries(['class', 'type', 'name', 'href', 'target', 'rel', 'role', 'placeholder', 'max', 'scope', 'aria-label', 'aria-busy'].map((p) => [p, attribute])),
  ...Object.fromEntries(['value', 'checked', 'selected', 'disabled'].map((p) => [p, property])),
};

/** @param {string} component @param {Record<string, any>} [props] @param {any[]} [children] @param {Record<string, any>} [events] @returns {Node} */
const el = (component, props = {}, children = [], events) => ({
  component,
  props: Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined)),
  children,
  ...(events ? { events } : {}),
});
/** @param {any[]} columns @param {any[][]} rows */
const table = (columns, rows) =>
  el('table', {}, [
    el('thead', {}, [el('tr', {}, columns.map((c) => el('th', { scope: 'col' }, [String(c)])))]),
    el('tbody', {}, rows.map((r) => el('tr', {}, r.map((c) => el('td', {}, [String(c ?? '')]))))),
  ]);
/** @type {Draw} */
const button = ({ component, props = {}, events }) => {
  const look = `button ${component === 'ui-danger-button' ? 'danger ' : ''}${props.variant ?? 'secondary'}`;
  if (props.href) return el('a', { class: look, href: props.href, target: props.target, rel: props.target ? 'noopener noreferrer' : undefined }, [props.text]);
  return el('button', { class: look, type: 'button', disabled: Boolean(props.loading), 'aria-busy': props.loading ? 'true' : undefined }, [props.text], events);
};
/** @type {Draw} */
const field = ({ component, props = {}, events }) =>
  el('label', { class: 'field' }, [props.label ?? '', el('input', { type: component === 'ui-date-picker' ? 'date' : (props.type ?? 'text'), value: props.value ?? '', placeholder: props.placeholder }, [], events)]);
/** @type {Draw} */
const group = ({ props = {} }, inside) => el('fieldset', {}, [...(props.label ? [el('legend', {}, [props.label])] : []), ...inside]);
/** @param {string} type @returns {Draw} */
const tick = (type) => ({ props = {}, events }) => el('label', { class: 'tick' }, [el('input', { type, name: props.name, value: props.value, checked: Boolean(props.checked) }, [], events), props.label ?? '']);

/** @type {Record<string, Draw>} */
const HTML = {
  'ui-layout-container': (_, inside) => el('div', { class: 'stack' }, inside),
  'ui-grid': ({ props = {} }, inside) => el('div', { class: `grid grid-${props.variant ?? '1'}` }, inside),
  'ui-grid-item': (_, inside) => el('div', { class: 'stack' }, inside),
  'ui-card': (_, __, slot) => {
    const [head, foot] = [slot('header'), slot('footer')];
    return el('section', { class: 'card stack' }, [...(head.length ? [el('header', {}, head)] : []), ...slot('default'), ...(foot.length ? [el('footer', { class: 'row' }, foot)] : [])]);
  },
  'ui-heading': ({ props = {} }, inside) => el(props.tagVariant ?? 'h2', { class: props.type }, inside),
  'ui-text-passage': ({ props = {} }, inside) => el('p', { class: props.size }, inside),
  'ui-badge': ({ props = {} }) => el('span', { class: `badge ${props.status ?? ''}` }, [props.text ?? '']),
  'ui-inline-alert': ({ props = {} }, inside) => el('div', { class: `note ${props.status ?? ''}`, role: 'status' }, inside),
  'ui-divider': () => el('hr'),
  'ui-button': button,
  'ui-danger-button': button,
  'ui-button-group': (_, inside) => el('div', { class: 'row' }, inside),
  'ui-field': field,
  'ui-date-picker': field,
  'ui-select': ({ props = {}, events }) =>
    el('label', { class: 'field' }, [props.label ?? '', el('select', {}, (props.items ?? []).map((/** @type {any} */ o) => el('option', { value: o.value, selected: String(o.value) === String(props.value) }, [String(o.label)])), events)]),
  'ui-checkbox-field': group,
  'ui-checkbox-field-item': tick('checkbox'),
  'ui-radio-field': group,
  'ui-radio-field-item': tick('radio'),
  'ui-progress-meter': ({ props = {} }) => el('progress', { max: props.max, value: props.value ?? 0, 'aria-label': props.label }),
  'ui-list': (_, inside) => el('ul', {}, inside),
  'ui-list-item': (_, inside) => el('li', {}, inside),
  'telos-dialog': (node, inside) => ({ component: 'telos-fold', props: node.props, children: inside }),
  'ui-table': ({ props = {} }) => table(props.columns.map((/** @type {any} */ c) => c.label), (props.rows ?? []).map((/** @type {any} */ r) => props.columns.map((/** @type {any} */ c) => r[c.key]))),
  // The browser has no chart element, so the same numbers are a table.
  'ui-chart': ({ props = {} }) => {
    const { labels = [], datasets = [] } = props.data ?? {};
    return table(['', ...datasets.map((/** @type {any} */ d) => d.label)], labels.map((/** @type {any} */ l, /** @type {number} */ i) => [l, ...datasets.map((/** @type {any} */ d) => d.data?.[i])]));
  },
};

const element = { type: 'object', properties: { props: { type: 'object', properties: PROPS }, children: { type: 'array' } } };
const pieces = /** @type {any} */ (roles.schema);
const components = { ...pieces.$defs.components, ...Object.fromEntries(TAGS.map((tag) => [tag, element])) };

export const html = defineLibrary('HTML', registerCatalog({ ...pieces, $id: 'html', $defs: { ...pieces.$defs, components } }), HTML);

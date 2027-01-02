// @ts-check
/**
 * What the compiler may emit, and so what a UI library has to draw: `ui-*`
 * roles such as ui-button and ui-card (roles.json), and `telos-*` page pieces,
 * which pieces.js draws for a library that has nothing of its own for them.
 */

import roles from './roles.json' with { type: 'json' };
import { registerCatalog } from './render/registry.js';

/** Backgrounds, by role. The last two flip everything on them to inverse. */
export const SURFACE_TONES = ['soft', 'tint', 'bold', 'dark'];

const text = { type: 'string' };
const number = { type: 'number' };
/** @param {string} type */
const live = (type) => ({ type, 'x-kind': 'property' });
const tone = { type: 'string', enum: SURFACE_TONES };

/** @param {Record<string, any>} props @param {boolean} [holds] */
const piece = (props, holds) => ({
  type: 'object',
  properties: { props: { type: 'object', properties: props }, ...(holds ? { children: { type: 'array' } } : {}) },
});

const PIECES = {
  'telos-page': piece({}, true),
  'telos-section': piece({ size: number, tone, place: { type: 'string', enum: ['head', 'lead', 'foot'] }, name: text, anchor: text, about: text, src: text }, true),
  'telos-surface': piece({ tone }, true),
  'telos-picture': piece({ size: number, about: text, src: text }),
  'telos-logo': piece({ name: text, src: text }),
  'telos-gap': piece({ size: number }),
  'telos-line': piece({ by: { type: 'string', enum: ['picture', 'words'] } }, true),
  'telos-empty': piece({ text, height: number }),
  'telos-links': piece({ form: { type: 'string', enum: ['web', 'flow'] }, size: number, label: text, unit: text, links: live('array'), things: live('array') }),
  'telos-chart': piece({ form: { type: 'string', enum: ['line', 'bar', 'pie', 'radar', 'quadrant'] }, height: number, label: text, data: live('object'), options: live('object') }),
  'telos-fold': piece({ label: text }, true),
  'telos-dialog': piece({ label: text }, true),
  'telos-steps': piece({}, true),
  'telos-step': piece({ stage: { type: 'string', enum: ['waiting', 'now', 'done', 'failed'] } }, true),
  'telos-slides': piece({ label: text }, true),
  'telos-slide': piece({}, true),
  'telos-talk': piece({}, true),
  'telos-said': piece({ who: text, mine: { type: 'boolean' } }, true),
  'telos-why': piece({ text }),
  'telos-source': piece({ title: text, url: text }),
  'telos-diff': piece({ before: text, after: text }),
  'telos-code': piece({ text }),
  'telos-prose': piece({ text }),
  'telos-writing': piece({ label: text, value: live('string'), placeholder: text }),
  'telos-range': piece({ label: text, min: number, max: number, step: number, value: live('number') }),
  'telos-rating': piece({ label: text, max: number, value: live('number') }),
  'telos-choices': piece({ label: text, items: live('array'), value: live('array') }),
  'telos-views': piece({ label: text, items: live('array'), value: live('string') }),
  'telos-toast': piece({ text }),
};
/** Props a library would write into the page as HTML. No app gets to fill them. */
const MARKUP = ['svg'];
/** @param {any} def */
const withoutMarkup = (def) => {
  const props = def.properties?.props;
  if (!props?.properties || !MARKUP.some((name) => name in props.properties)) return def;
  const kept = Object.fromEntries(Object.entries(props.properties).filter(([name]) => !MARKUP.includes(name)));
  return { ...def, properties: { ...def.properties, props: { ...props, properties: kept } } };
};
const INSIDE = Object.keys(PIECES).filter((name) => !['telos-page', 'telos-section', 'telos-step', 'telos-slide', 'telos-said'].includes(name));
const HOLDERS = ['layout-container', 'grid-item'];

/**
 * A catalog with the page pieces added.
 * @param {any} catalog @param {string} [prefix]  what its own names start with
 */
export function withPieces(catalog, prefix = 'ui-') {
  const own = Object.entries(catalog.$defs.components).map(([name, def]) => [name, withoutMarkup(def)]);
  const components = { ...Object.fromEntries(own), ...PIECES };
  /** @param {any} region */
  const admit = (region) => (Array.isArray(region?.['x-accepts']) ? { ...region, 'x-accepts': [...region['x-accepts'], ...INSIDE] } : region);
  for (const name of HOLDERS.map((holder) => prefix + holder)) {
    const def = components[name];
    components[name] = { ...def, properties: { ...def.properties, children: admit(def.properties.children) } };
  }
  const card = components[`${prefix}card`];
  const slots = card.properties.slots;
  const parts = { ...slots.properties, default: admit(slots.properties.default) };
  components[`${prefix}card`] = { ...card, properties: { ...card.properties, slots: { ...slots, properties: parts } } };
  return { ...catalog, $defs: { ...catalog.$defs, components } };
}

/** Every role a library has to draw. */
export const ROLES = Object.keys(roles.$defs.components);
/** What a compiled program is checked against. */
export const catalog = registerCatalog(withPieces(roles));

/**
 * ui-chart drawn by the page's own chart piece, for a library that has no chart
 * or whose chart cannot draw this one.
 * @param {import('./library.js').Node} node @returns {any}
 */
export const chartPiece = ({ props = {} }) => ({
  component: 'telos-chart',
  props: { form: props.type, height: props.height, label: props['aria-label'], data: props.data ?? {}, options: props.options ?? {} },
});

// @ts-check
// cre8 web components. Roles are named after cre8's own components, so drawing
// with it is a change of prefix.

import cre8 from '@tmorrow/cre8-wc/a2ui/catalog.json' with { type: 'json' };
import { registerCatalog } from '../core/render/registry.js';
import { withPieces } from '../core/roles.js';

/** @param {any} node @returns {any} */
const draw = (node) =>
  typeof node === 'string'
    ? node
    : {
        ...node,
        component: node.component.replace(/^ui-/, 'cre8-'),
        ...(node.children ? { children: node.children.map(draw) } : {}),
        ...(node.slots ? { slots: Object.fromEntries(Object.entries(node.slots).map(([name, inside]) => [name, inside.map(draw)])) } : {}),
      };

/** @type {import('../core/library.js').Library} */
export const cre8Library = { name: 'cre8', catalog: registerCatalog(withPieces(cre8, 'cre8-')), draw };

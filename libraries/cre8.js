// @ts-check
// cre8 web components. Roles are named after cre8's own components, so drawing
// with it is a change of prefix.

import cre8 from '@tmorrow/cre8-wc/a2ui/catalog.json' with { type: 'json' };
import { registerCatalog } from '../core/render/registry.js';
import { chartPiece, withPieces } from '../core/roles.js';

/** @param {any} node @returns {any} */
const draw = (node) =>
  typeof node === 'string'
    ? node
    : // cre8-chart's tooltip reads the wrong axis when bars lie on their side.
      node.component === 'ui-chart' && node.props?.options?.indexAxis === 'y'
      ? chartPiece(node)
      : {
        ...node,
        component: node.component.replace(/^ui-/, 'cre8-'),
        ...(node.children ? { children: node.children.map(draw) } : {}),
        ...(node.slots ? { slots: Object.fromEntries(Object.entries(node.slots).map(([name, inside]) => [name, inside.map(draw)])) } : {}),
      };

/** @type {import('../core/library.js').Library} */
export const cre8Library = { name: 'cre8', catalog: registerCatalog(withPieces(cre8, 'cre8-')), draw };

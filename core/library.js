// @ts-check
/**
 * The seam between what a program means and what draws it.
 *
 * Telos compiles to a tree of roles (roles.js). A UI library is a table from
 * role to its own component: it gets each role with real values already in place
 * (no expressions, no lists to expand) and returns what to draw. Everything
 * else, the language, the actions, the state and the diffing, is shared.
 *
 * ../libraries/html.js is the smallest: the browser's own elements. A library
 * with a renderer of its own, such as React, gives `render` instead.
 */

/** @typedef {{ component: string, props?: Record<string, any>, children?: any[], slots?: Record<string, any[]>, events?: Record<string, any> }} Node */
/** @typedef {(node: Node, inside: any[], slot: (name: string) => any[]) => Node} Draw */
/** @typedef {{ draw: (spec: any) => void, close: () => void }} View  what is on the page */
/**
 * A library maps roles to elements the shared renderer creates (`catalog` and
 * `draw`), or, when it has a renderer of its own such as React, brings that
 * (`render`), and is handed every frame in roles. `send` runs a handler.
 * @typedef {{ name: string, catalog?: any, draw?: (spec: any) => any,
 *   render?: (root: HTMLElement, send: (handler: string, value?: unknown) => void, onError: (message: string) => void) => View }} Library
 */

/**
 * @param {string} name @param {any} catalog  the components it may emit
 * @param {Record<string, Draw>} table  role to component; a role left out is drawn as it is
 * @returns {Library}
 */
export function defineLibrary(name, catalog, table) {
  /** @param {any} node @returns {any} */
  const draw = (node) => {
    if (typeof node === 'string') return node;
    const inside = (node.children ?? []).map(draw);
    const slot = (/** @type {string} */ key) => (node.slots?.[key] ?? []).map(draw);
    const own = Object.hasOwn(table, node.component) ? table[node.component] : undefined;
    return own ? own(node, inside, slot) : { ...node, ...(node.children ? { children: inside } : {}) };
  };
  return { name, catalog, draw };
}

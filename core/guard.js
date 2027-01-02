// @ts-check
/**
 * What an app may put on the page, checked on every frame, after its values are
 * filled in and before any library draws it. The validator reads a program once;
 * an address made of what someone types exists only here.
 */

import { isAddress } from './hosts.js';
import { validateSpec } from './render/registry.js';
import { catalog } from './roles.js';

/** An image that asks for nothing, so the words for it show instead. */
const NO_PICTURE = 'data:,';
const PICTURES = new Set(['telos-picture', 'telos-logo', 'telos-section']);

/** A link opens a web page or a section, never a script. @param {unknown} href */
function linkAllowed(href) {
  if (typeof href !== 'string') return false;
  if (href.startsWith('#')) return true;
  try {
    return new URL(href).protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * @template {{ component: string, props?: Record<string, any>, children?: any[], slots?: Record<string, any[]> }} Node
 * @param {Node} frame  roles, with every value in place; changed where it asks for too much
 * @param {(address: string) => boolean} pictures  which picture addresses may load
 * @param {(address: string) => void} [refused]  hears each picture address that was left out
 * @returns {Node}
 */
export function guard(frame, pictures, refused) {
  /** @param {any} node */
  const visit = (node) => {
    if (!node || typeof node !== 'object') return;
    const { component, props } = node;
    if (props) {
      for (const key of ['href', 'url']) if (key in props && !linkAllowed(props[key])) delete props[key];
      if (PICTURES.has(component)) {
        const named = isAddress(props.about);
        const address = props.src || (named ? props.about : '');
        if (address && !pictures(String(address))) {
          refused?.(String(address));
          delete props.src;
          if (component === 'telos-picture') props.src = NO_PICTURE;
          // A section has nowhere to show the words, and would ask for a picture of them.
          if (named || component === 'telos-section') delete props.about;
        }
      }
    }
    for (const child of node.children ?? []) visit(child);
    for (const inside of Object.values(node.slots ?? {})) for (const child of /** @type {any[]} */ (inside)) visit(child);
  };
  visit(frame);
  validateSpec(frame, catalog);
  return frame;
}

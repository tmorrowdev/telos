// @ts-check
/**
 * The UI libraries the playground can draw with. To bring your own, write a
 * table from roles to your components (libraries/html.js is the example) and add
 * it here. Each is fetched when first picked.
 * @type {Record<string, { label: string, load: () => Promise<import('../core/library.js').Library> }>}
 */
export const LIBRARIES = {
  html: {
    label: 'HTML',
    load: async () => {
      const [{ html }] = await Promise.all([import('../libraries/html.js'), import('../libraries/html.css')]);
      return html;
    },
  },
  cre8: {
    label: 'cre8',
    load: async () => {
      const [{ cre8Library }] = await Promise.all([
        import('../libraries/cre8.js'),
        import('@tmorrow/cre8-wc/cdn/cre8-wc.esm.js'),
        import('@tmorrow/cre8-wc/design-tokens/brands/cre8-a2ui/css/tokens_cre8-a2ui.css'),
        import('../libraries/cre8.css'),
      ]);
      return cre8Library;
    },
  },
};

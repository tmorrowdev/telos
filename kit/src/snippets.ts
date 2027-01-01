/** The Telos shown on the docs page. A snippet that leans on names defined elsewhere carries them in data-setup. */
const plain = (html: string) => html.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#10;/g, '\n').replace(/&amp;/g, '&');

export interface Snippet {
  name: string;
  whole: string;
}
export function snippets(page: string): Snippet[] {
  return [...page.matchAll(/<pre data-telos="([^"]+)"(?: data-setup="([^"]*)")?>([\s\S]*?)<\/pre>/g)].map(([, name, setup, text]) => ({ name, whole: [setup && plain(setup), plain(text)].filter(Boolean).join('\n') }));
}

# Telos kit

The Telos docs site, agent tools and skills, built from this repo's compiler, prompt, examples and libraries.

```sh
pnpm install          # in the repo root
cd kit && pnpm install
pnpm test             # builds everything, then drives the tools over stdio
```

| Output | What it is |
| --- | --- |
| `dist/site/` | The docs, as static files. For `example.com/telos`, build with `SITE_BASE=/telos/` |
| `plugin/` | The plugin: `telos-write` and `telos-renderer` skills, and `telos_validate`, `telos_render` and `telos_reference` tools |

The build stops if an example app, or any runnable Telos on the docs page, does not compile. The language reference is cut from `core/prompt.js`, so change it there and build again.

The preview server listens on 127.0.0.1 only. Apps call the web APIs in `core/hosts.js` straight from the page, as they do in the playground. Each app page also tells the browser to allow only those addresses.

`plugin/server/` is committed, because Claude Code installs the plugin straight from this repo and runs no build. After changing `core/`, `libraries/` or `kit/src/`, run `pnpm build`, raise `version` in `plugin/.claude-plugin/plugin.json`, and commit both.

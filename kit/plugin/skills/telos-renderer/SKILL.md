---
name: telos-renderer
description: Draw Telos with another component library, such as shadcn/ui, MUI, Chakra or an in-house design system. Use when asked to add, port or fix a Telos renderer or library mapping.
---

# Add a library to Telos

Telos compiles to a tree of roles, such as `ui-button` and `ui-card`. A library draws each role. The language, state, actions, undo and validation stay in `core/`, so a mapping never touches them.

This needs the source from https://github.com/tmorrowdev/telos. If it is not here, ask before cloning it.

## Choose the way in

- **The library is custom elements or plain HTML:** call `defineLibrary(name, catalog, table)` from `core/library.js`. `table` maps a role to `(node, inside, slot) => node`. Start from `libraries/html.js`. `libraries/cre8.js` shows the short case, where the components match the roles by name.
- **The library has its own renderer (React, Vue, Svelte):** return `{ name, render(root, send, onError) }`, where `render` returns `{ draw(spec), close() }`. The `Library` type in `core/library.js` is the contract. The repo has no example of this one yet.

## What a drawing gets

`{ component, props, children, slots, events }`, with real values already filled in: no expressions and no lists to expand. With `render`, report what a person did with `send(handler, value)`, using the handler in `events`. Send the new value itself: text for a field, a boolean for a checkbox, a number for a slider.

`references/roles.md` lists every role and the values it carries.

## Steps

1. Map the `ui-*` roles in `references/roles.md` that the library already has. Use its own components, not restyled `div`s.
2. For a role it lacks, build it from the library's parts. Never drop one silently: with `render`, an unknown role must reach `onError`.
3. With `defineLibrary`, the `telos-*` pieces are drawn by `core/pieces.js` unless the table replaces them. With `render`, you draw them too.
4. If the library has no chart, or cannot draw one kind, map `ui-chart` to `chartPiece` from `core/roles.js`.
5. Keep the meaning of weight. The main action, a normal one, a quiet one and a destructive one must look different.
6. Put a surface's `header` and `footer` slots where the library puts them. This is where a library should look like itself.
7. Map the library's tokens to the `--telos-*` names in `core/theme.css`, as `libraries/cre8.css` does, so pages, charts and diagrams match it.
8. Handle the four section tones (`soft`, `tint`, `bold`, `dark`). Text and controls on `bold` and `dark` have to stay readable, muted text included.
9. Add it to `LIBRARIES` in `playground/libraries.js`. Add a test beside the ones for HTML and cre8 in `test/`, then run `pnpm test` and `pnpm typecheck`.
10. Run `pnpm dev`, switch between libraries with an app open, and confirm nothing typed or added is lost.

## Check by hand

- Focus and the caret stay put while typing in a field that updates other parts of the page.
- Menus, dialogs and popovers open inside the app's root, so they keep its theme.
- Every control has a label a screen reader can find, and works from the keyboard.
- `todo-list`, `shop-sales`, `trip-agent`, `checkout-flow` and `coffee-bar` all draw with no reported error.

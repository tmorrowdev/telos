# Telos

**Build front ends with AI, without running its code.**

Telos is an open source language for AI-built screens that keeps you in control.

AI can build a front end in seconds. The risky part is running code it wrote inside your product. With Telos, the model writes a short script that says what each part is for. Telos checks the script and runs it itself, so nothing the model writes runs as JavaScript, and an app can read only the web APIs on a list you control.

Your component library draws the result. The model that writes the screens never sees that library's names or code, and the same script runs on a different library without being rewritten.

Here is a complete script:

```
bill = 86.40
tip = 18%
people = 3
total = bill + bill * tip

[
  ### "Split the bill"
  ? bill   ? tip in [15%, 18%, 20%, 25%]   ? people
  ---
  ### "Each person pays {currency(total / max(1, people))}"
]
```

It draws three inputs and a total that stays up to date. The script never names a component, color or font; the UI library decides those.

## How it works

1. **The agent writes a script.** Its prompt teaches it the language, and all it has to return is text, so you can use any model.
2. **Telos checks it.** Errors go back to the agent to fix, with line numbers where possible, for up to five tries.
3. **Telos draws it.** The script compiles to roles such as `ui-button`, and your UI library turns each role into a real component.
4. **Telos runs it.** State, formulas and actions work in the page. An action can also ask the model or call a web API.

To change the UI, ask again: the agent gets the current script along with your request.

## What keeps it safe

A script is data. Telos reads it, checks it and runs it with its own code, so there is no JavaScript from the model to trust.

- **No generated code runs.** A script can use only the marks, functions and actions Telos has. Text from a script or a model is drawn as text, never as HTML, and no component accepts markup.
- **Web APIs come from a list.** An app can read only the addresses in [core/hosts.js](core/hosts.js). You change that list in code; a script can't.
- **Pictures come from a list too.** A picture's address is also a request, so an app loads pictures only from the places in the same file. To decide another way, pass `pictures: (address) => boolean` to `ProgramRuntime`.
- **Links open web pages, and saved files hold data.** A link can't run a script, and an app can save `.txt`, `.csv`, `.tsv`, `.json`, `.md` and `.ics` files only.

These hold when the app runs, not only when its source is checked. [test/claims.test.ts](test/claims.test.ts) tries to break each one.

What this doesn't cover:

- **The model you connect.** An app can send it what someone typed, and can ask it things without a press. You pay for that.
- **Links someone presses.** A link's address can include what they typed.
- **What an app says.** A script can still be wrong, or ask for something it shouldn't.
- **A library you add.** Telos checks what it hands over, and your components have to treat it as text.

## Try it

You need Node 22.18 or later and [pnpm](https://pnpm.io).

```sh
git clone https://github.com/tmorrowdev/telos.git
cd telos
pnpm install
pnpm dev
```

Open http://localhost:5173. You can paste the script above into **Source** without connecting a model.

To have a model write the script, choose a service in the **Model** panel:

| Service | What you need |
| --- | --- |
| OpenRouter | Sign in from the page |
| Anthropic | An API key |
| OpenAI | An API key and a model name |
| Ollama, LM Studio, vLLM or another OpenAI-compatible service | Its address and a model name, plus a key if it requires one |

There is no Telos server. The page calls the service directly, and your key stays in the browser tab until you close it.

## Use it from Claude Code

The plugin has two skills, for writing Telos and for mapping it to another component library, and three tools that check, preview and look up Telos on your computer. It needs Node 22 or later.

```
/plugin install telos --marketplace tmorrowdev/telos
```

On a Claude Code older than 2.1.275, run `/plugin marketplace add tmorrowdev/telos`, then `/plugin install telos@telos`.

## The language

| Mark | Meaning | Example |
| --- | --- | --- |
| `name = value` | Memory, or a formula that stays up to date | `total = sum(cart.price)` |
| `#` to `####` | Show something, from fine print to one large value | `### "To-do list"` |
| `?` | Ask for a value; its type picks the control | `? size in ["S", "M"]` |
| `!` to `!!!` | Do something, from a quiet button to the main action | `!!! "Add" { n += 1 }` |
| `*` to `****` | Repeat for each item, from rows to a dense grid | `* todos` |
| `[ ]` | Group things on a surface | |
| `->` and `else` | Show or do something only when a condition holds | `done -> # "Finished"` |
| `<~` | Wait for a model or a web API | `ideas <~ "Suggest 3 dinners" as [text]` |

Charts are named, with [Mermaid](https://mermaid.js.org)'s words and live values, so the script decides what is drawn: `xychart`, `pie`, `radar`, `quadrantChart`, `sankey`, or `table` for the rows themselves.

```
xychart "Revenue"
  x-axis sales.month
  bar sales.revenue
  line sales.target
```

There are also marks for diagrams, pictures and full web pages. [core/prompt.js](core/prompt.js) has the full guide, which is also what the model reads. [core/examples.js](core/examples.js) has complete scripts.

## Make it your own

You can swap both ends of the layer: the model that writes the script and the UI library that draws it.

### Bring your own model

A model is a function that takes `{ system, messages, signal }` and yields text. [models/compatible.js](models/compatible.js) is a short example. To offer yours in the playground, add it to [models/index.js](models/index.js).

### Bring your own UI library

A UI library maps roles such as `ui-button` and `ui-card` to its own components with `defineLibrary`, or supplies its own `render` function for a framework such as React. Start from [libraries/html.js](libraries/html.js), then add yours to [playground/libraries.js](playground/libraries.js). [libraries/cre8.js](libraries/cre8.js) does the same for the cre8 web components.

## What a script can reach

A script can ask the model you chose and read from a short list of public APIs in [core/hosts.js](core/hosts.js), including weather, exchange rates and Wikipedia. It can't add to that list. Its data lives in the page and is lost on reload.

## Development

```sh
pnpm test        # run the tests
pnpm typecheck   # check types
pnpm build       # build the playground into dist/
```

| Folder | What's in it |
| --- | --- |
| `core/` | The parser, validator, runtime and model prompt |
| `models/` | Model services |
| `libraries/` | UI libraries |
| `playground/` | A page for trying Telos |
| `kit/` | The docs site, and a plugin with skills and tools for coding agents |
| `test/` | Tests |

## License

[BSD 3-Clause](LICENSE)

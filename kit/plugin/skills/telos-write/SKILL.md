---
name: telos-write
description: Write or change Telos (.telos) source, a language for front ends written by AI, where none of the source runs as JavaScript and no component is named. Use when asked for a Telos app, tool, chart, page or site, or to edit or fix one.
---

# Write Telos

Telos says what each part of an interface is for and how much it matters. Fixed rules choose the components. Never write a component name, HTML, CSS, a colour or a pixel size.

## Steps

1. Read `references/language.md` before the first draft in a conversation. It is the guide Telos gives its own model. `telos_reference` gives the same text by topic, and `example:<name>` gives a complete app.
2. Read the example closest to the request: `todo-list` (a list), `tip-calculator` (a calculation), `weather` (a web API), `shop-sales` (charts and tabs), `study-buddy` (a model), `trip-agent` (an AI plan with consent), `checkout-flow` (connections), `coffee-bar` or `maker-row` (a site).
3. Write the whole source, not a fragment.
4. Run `telos_validate`. Fix every problem it lists and run it again until it is valid. If the tool is missing, say the source has not been checked.
5. Offer `telos_render` so the person can see it. Use `compare` when they care about more than one library.

## What is easy to get wrong

- **Scale runs opposite to Markdown.** `#` is fine print and `####` is the biggest thing on the page. A title is `###`.
- **Names are defined at the top** as `name = value`. A `?` or an action can only change a name that exists.
- **Memory or formula is decided by use.** If an action or a `?` changes it, it is memory. Do not write to a formula.
- **To change or remove items, loop over the list itself**, with `where` if needed. Items of `sort(…)`, `filter(…)` or a formula are copies.
- **Charts use Mermaid's words but not its syntax.** Labels go in quotes, parts are indented under the chart, and each part takes a list, usually a field: `bar "Actual" sales.revenue`. A single number where a list belongs can pass the check and draw an empty chart, so look at the result.
- **Steps go one per line.** Two on one line need a comma between them.
- **A wait (`x <~ …`) needs a starting value** for `x`, and only the web addresses in the reference work.
- **Never invent** picture addresses, sources, reviews or statistics. Mark sample data as sample data.

## Before showing it

- One `!!!` per surface, on the thing the person came to do.
- Every list that can be empty has an `else`.
- Anything with consequences asks first with `!?`, and the second string says what is at stake.
- What a model decided carries a reason (`^ "…"`), and can be undone.

When editing, keep everything the person did not mention, including names.

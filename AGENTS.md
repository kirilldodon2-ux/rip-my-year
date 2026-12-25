# Unwrap My Year, notes for agents

**Using it for someone:** read [skills/unwrap-my-year/SKILL.md](skills/unwrap-my-year/SKILL.md) and follow it. It is plain Markdown, so it works without skill or plugin support. You fill one `pack.json` and, when no ready picture fits, draw a simple SVG next to it. Do not write or change the page's code.

**Changing this repository:**

- `skills/unwrap-my-year/` is what people install. Keep it self-contained: no links to files outside it, no dependencies.
- One state decides everything on screen (`place()` in `engine.js`). Do not add a second place that shows, hides or moves cards.
- Animate only `transform` and `opacity`, only on the front card. One shadow per card, never on text.
- Motion is counted from time, never from frames.
- After changing the engine or an example, build both examples again: the finished pages are in the repository.
- When a check fails, fix the engine. Change the check only if it is wrong, and say why.
- Example data is invented. Never add a real person's files, names or numbers.
- The version lives in `SKILL.md`, `.claude-plugin/` and `.codex-plugin/`. Change all of them together.

**Checks.** `PW` is the path to an installed `playwright` package. Run them after every change:

| Command | What it proves |
| --- | --- |
| `python3 tests/test_build.py` | the build refuses wrong, invented and private content with a clear message |
| `python3 tests/long_packs.py <folder>`, then `node tests/texts.cjs <pages>` | the longest English, Russian and German texts fit and stay readable |
| `node tests/check.cjs <page>` | five screen sizes: first tap, edges, hurried taps, shadows, reduced motion, no network |
| `node tests/interact.cjs <page>` | keyboard, focus, Save, swipe (swipe in Chrome only) |
| `node tests/resize.cjs <page>` | turning the phone and stretching the window |
| `node tests/smooth.cjs <page>` | frames and memory with the processor slowed down four times |

`tools/objects.cjs` prints every letter object on one sheet, `tools/film.cjs` records a pack being opened, and `tools/make_*.py` invent the example data.

# Unwrap My Year

**Give your agent the files from your year. Get back a pack of sealed foil cards that tear open one by one.** A skill for Claude Code, Codex, Cursor, Antigravity, Copilot, Gemini CLI and other AI agents. For a shop, a studio, a freelancer or a person.

![Two packs being opened, a café's and a translator's. The foil bursts into pieces, letters gather into a cup of coffee, the card turns over and shows where the number comes from.](media/demo.gif)

**[Tear one open](https://kirilldodon2-ux.github.io/unwrap-my-year/)** · [another one](https://kirilldodon2-ux.github.io/unwrap-my-year/comma-desk.html)

It is not a report. The café in this example sold 58,751 cups, and nobody will remember that. They will remember that it was once silent for 47 minutes, and that a dog broke one of the 31 cups.

Free for personal use, study and teaching. For business or client work, [write to me](mailto:hello@dodon.one).

## Install

```sh
npx skills add kirilldodon2-ux/unwrap-my-year
```

It needs Node 22 and asks which of your agents should get the skill. The skill itself needs only Python 3.9 or newer. Then ask your agent:

> Turn the files in this folder into cards about our year.

> Make a year in review of my freelance work from this time log and my notes.

> What was surprising about our café's year? Make it cards.

<details>
<summary>Install without npx: Claude Code plugin, by hand, local models</summary>

**Claude Code plugin**

```
/plugin marketplace add kirilldodon2-ux/unwrap-my-year
/plugin install unwrap-my-year@unwrap-my-year
```

**By hand.** Copy the [skills/unwrap-my-year](skills/unwrap-my-year) folder into your project:

| Agent | Where |
| --- | --- |
| Claude Code | `.claude/skills/unwrap-my-year/` |
| Codex | `.agents/skills/unwrap-my-year/` |
| Cursor | `.agents/skills/unwrap-my-year/` or `.cursor/skills/unwrap-my-year/` |
| Antigravity, GitHub Copilot, Gemini CLI, OpenCode, Windsurf | `.agents/skills/unwrap-my-year/` |
| Other agents with skills | the folder named in their documentation |
| Local models and anything else | anywhere, then say "Read unwrap-my-year/SKILL.md and follow it" |

</details>

## What happens

1. You give anything you have: a till export, a time log, invoices, notes, a list from memory.
2. The agent looks for six to ten surprising facts. The build **counts every number again from your files** and refuses the ones it cannot find there.
3. It picks a picture for each fact from 23 ready ones, or draws what your work needs: a tooth, scissors, your logo. The engine prints it in letters from that card.
4. The agent shows you the list. Anything it marks as private, such as money, customers, staff or illness, stays out unless you say yes to that card.
5. You get one HTML file of about 65 KB. It opens on a phone and a computer, works without internet, and can go on any website. Every card also saves as a 1080 × 1920 picture for stories.

![Three cards and their backs. The back of each card lists the numbers the fact is made of and where they were counted.](media/front-and-back.png)

![Three simple grey drawings, a tooth, scissors and a car, and the same three printed in letters on cards.](media/drawings.png)

Top row: what the agent draws when nothing ready fits. Bottom row: what the engine makes of it.

## Your files stay yours

- The skill has no server and sends nothing. The finished page is blocked from loading or sending anything, too.
- Your agent does read your files. If it runs in a cloud, they go there under its own terms.
- Only the words on the cards get into the page. File names, proofs and your permission stay out. A chart keeps ten shades, not the figures.
- E-mails, phones, links and values from customer columns stop the build.

The build cannot catch everything. Numbers written as words on a card, the reasons behind a number, and whether the agent really asked you are for you to check. Read the cards before you share them.

## Two examples

Everything in them is invented, and the scripts that invented it are in [tools](tools).

- **Pigeon Hour, a café:** [its files](skills/unwrap-my-year/examples/coffee-shop/data), [pack.json](skills/unwrap-my-year/examples/coffee-shop/pack.json), [the finished pack](https://kirilldodon2-ux.github.io/unwrap-my-year/)
- **The Comma Desk, a translator:** [the files](skills/unwrap-my-year/examples/freelancer/data), [pack.json](skills/unwrap-my-year/examples/freelancer/pack.json), [the finished pack](https://kirilldodon2-ux.github.io/unwrap-my-year/comma-desk.html)

## Use it without an agent

```sh
python3 skills/unwrap-my-year/scripts/build.py pack.json --list   # the facts, counted again
python3 skills/unwrap-my-year/scripts/build.py pack.json          # the page
python3 skills/unwrap-my-year/scripts/stills.py pack.html         # all cards as pictures, needs Chrome, Chromium or Edge
```

[Every field of pack.json](skills/unwrap-my-year/references/pack.md): six to ten cards, five colours, 23 things made of letters, two charts, and any simple SVG as a picture. Buttons are ready in English, Russian and German. For another language in Latin, Cyrillic or Greek letters, a few short button words need translating.

## Why it does not flicker

The first version of this idea was made by hand for one site and broke in many ways. Each bug became a rule in the engine and, where it can be measured, a check in [tests](tests).

| What went wrong | Why | The rule now |
| --- | --- | --- |
| Cards flickered at their edges | the tilting card was its own hover target and slid out from under the pointer | the target is flat and still, only the picture inside tilts |
| The back showed too early or too late | a separate timer swapped the sides | the turn itself swaps them, at the edge |
| The first tap was lost on phones | the button became active only after a pointer moved | plain buttons, active from the start |
| Taps did nothing while pieces were flying | input waited for the animation | input never waits |
| Phones slowed down | every card animated, glowed and blended | only the front card moves, one soft shadow each |

It is tested in Chrome and in Playwright's WebKit, the engine behind Safari. It has not been tested on a real iPhone, Windows or Linux yet.

## Checks

```sh
python3 tests/test_build.py
npm install --no-save playwright && npx playwright install webkit
export PW="$PWD/node_modules/playwright"
node tests/check.cjs skills/unwrap-my-year/examples/coffee-shop/pack.html
```

The browser checks use the Chrome on your computer and Playwright's WebKit. [AGENTS.md](AGENTS.md) lists the rest.

## Later

Letters beyond Latin, Cyrillic and Greek.

## License

Free for personal use, study, teaching and noncommercial organizations: [PolyForm Noncommercial 1.0.0](LICENSE). It covers the code, the documentation and the invented examples. Commercial use, for a business or for clients, needs a license from me: [hello@dodon.one](mailto:hello@dodon.one). No dependencies, and no fonts or pictures by other people.

Grown from the cards on [dodon.one](https://dodon.one/) by Kirill Dodon. Also from the same place: [Roast My Business](https://github.com/kirilldodon2-ux/roast-my-business), [Fly My Doodle](https://github.com/kirilldodon2-ux/fly-my-doodle), [Chalk It](https://github.com/kirilldodon2-ux/chalk-it).

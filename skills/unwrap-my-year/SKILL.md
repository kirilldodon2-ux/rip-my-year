---
name: unwrap-my-year
description: Turn anyone's year into a pack of sealed foil cards that tear open one by one, in one offline HTML file. Use when a person, freelancer, shop, café or small team wants a year in review, a yearly recap, an annual summary people will enjoy, or "a wrapped" for their own work, from any material they have (CSV exports, JSON, notes, a pasted list), even if they only ask what was interesting about their year. The build recounts every number from their files and refuses invented or private ones. Not for dashboards, financial reports or slide decks.
license: PolyForm-Noncommercial-1.0.0
compatibility: Needs Python 3.9 or newer, nothing to install. The result opens in any current browser without internet.
metadata:
  author: Kirill Dodon
  version: "1.0.0"
---

# Unwrap My Year

You find six to ten true, surprising facts in someone's year and write them into one `pack.json`. A tested engine turns that file into the cards. You never write HTML, CSS or layout: if a card looks wrong, change its words.

Everything stays on this computer. Do not upload the owner's files or look the owner up online.

## 1. Collect

Take whatever they have: a till export, a calendar, invoices, a time log, chat notes, a list typed from memory. Make a new folder with a `data/` folder in it, and copy the files there. Never change the originals.

- CSV, JSON, Markdown and plain text work as they are. Dates like `2026-03-14` and `14.03.2026` are understood; for others make a copy with the dates rewritten.
- Excel, PDF, photos: write what they say into a CSV or text file in `data/`, and ask the owner to check it.
- Something the owner tells you in the chat is a source, too. Write it down word for word in `data/notes.md`.

If there is not enough for six good facts, ask one question that gets more: "What broke? What did you say most often? What was the strangest day?"

## 2. Find the facts

Read everything and count. Make yourself a list of about fifteen, then keep the best six to ten. A good fact makes the owner say "really?" or laugh, or go quiet. **Totals are not facts.** "58,751 cups" is a report. "47 minutes without a single customer" is a story.

Look for:

- the record and what happened that day; the longest gap; the emptiest hour
- the same thing repeated absurdly often; the thing that happened exactly once
- what people expected against what was true
- a small failure told with affection
- what was left over, lost, broken, kept
- one quiet, warm fact for the last card

Mix them: no two cards with the same kind of fact, no more than two about one subject.

Rules without exceptions:

- Every number comes from the material. If you cannot point at the line, leave the fact out. Do not estimate, round up or add colour that is not in the files, such as weather or reasons.
- Check that a record is a record, and that "the only one" is the only one.
- No names, e-mails, phones or addresses of customers or staff.

## 3. Write them into pack.json

Read [references/pack.md](references/pack.md): every field, every kind of proof, the pictures and the limits. Start from [the café](examples/coffee-shop/pack.json) or [the freelancer](examples/freelancer/pack.json).

How the words work together:

- `ask` is on the foil. It is a question that makes a person want to tear it: "Who breaks all the cups?"
- `big` is the answer, up to 12 characters: a number, a time, a word.
- `say` finishes the sentence that `big` began: "31" / "cups broken. Thirty by us. One by a dog." The question is gone once the foil is torn, so read `big` and `say` without it.
- `rows` on the back show what the answer is made of. Each one has a proof. One honest row is better than three to fill the space.

Write in the owner's language and in the owner's voice, "we" for a shop, "I" for one person. Short sentences. No exclamation marks, no emoji, no praise of the reader.

Choose the picture for the thing the fact is about. There are 23 ready objects; when the right thing is not among them, **draw it yourself** as a simple SVG silhouette, as [references/pack.md](references/pack.md#pictures) shows. A barber's card needs scissors, not the nearest thing in the list. Use a chart for one or two cards at most, when the pattern itself is the story.

Put every personal name you saw in the material into `keep_out`, unless it is the owner's own or an animal's.

## 4. Show the owner before building

```sh
python3 scripts/build.py path/to/pack.json --list
```

This recounts everything and prints the facts with their sources, marking those that touch money, people or illness. Send the owner that list in plain words. The marks are only a first net: add your own for anything a person could mind, for example a quarrel, a found letter, a bad month. Put the reason into `sensitive`.

**A marked card stays out unless the owner says yes to that very card.** Ask, then wait. Write their words into `owner_said`. Never write a yes they did not give. If you cannot ask, leave those cards out and say so at the end.

Ask about anything you had to guess, too, such as which record belongs to which story.

## 5. Build

```sh
python3 scripts/build.py path/to/pack.json
```

It writes `pack.html` next to `pack.json`.

When it says "Not built", it names the card and the reason. Correct the fact, or shorten the text. **Never edit the engine or the checks to get past a refusal**, and never bend a proof until it passes.

## 6. Look at it

```sh
python3 scripts/stills.py path/to/pack.html
```

It saves the front and the back of every card into `stills/`, with the Chrome, Chromium or Edge on this computer. Look at each picture. Can you tell at once what your own drawings are? If not, draw them simpler and build again. Read every card as a stranger: is it clear without the question and without the files? If you can click in a browser, also tear a few cards and press "All cards".

If you cannot do either, say that you have not seen the result.

## 7. Hand it over

Tell the owner:

- where `pack.html` is. It is one file: it can be sent, opened offline or put on any website.
- what is inside: only the words on the cards. The files, the proofs and their permission are not in it. A chart keeps ten shades of grey, not the figures.
- that Save under each card makes a 1080 × 1920 picture for stories, and that all of them are already in `stills/`.
- not to send the `data/` folder along: it has their files.
- which facts you left out, and why.

## Limits

- Six to ten cards, one year, five colours.
- Letters: Latin, Cyrillic and Greek. Buttons are ready in English, Russian and German; for another language you translate six short words.
- The build cannot check numbers written as words, the reasons you give, or whether you really asked the owner. That part is yours.

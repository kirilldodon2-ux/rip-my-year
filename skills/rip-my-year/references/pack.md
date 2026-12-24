# pack.json

One file holds everything the cards say. The build recounts every number from the owner's files and refuses a pack that does not hold up.

```json
{
  "title": "Pigeon Hour",
  "year": "2026",
  "lang": "en",
  "theme": "rose",
  "files": ["data/till-days-2026.csv", "data/notes-2026.md"],
  "cards": [
    {
      "ask": "Who breaks all the cups?",
      "big": "31",
      "say": "cups broken. Thirty by us. One by a dog.",
      "picture": { "object": "broken cup" },
      "rows": [
        { "what": "Broken by people who work here", "value": "30", "proof": { "file": "data/notes-2026.md", "quote": "30 were us" } },
        { "what": "Broken in all", "value": "31", "proof": { "file": "data/notes-2026.md", "quote": "Tally on the wall: 31 since January" } }
      ],
      "source": "From the tally on the wall.",
      "owner_said": "Yes, everyone knows"
    }
  ]
}
```

File paths are relative to `pack.json`. `files` lists every file the owner gave you, used or not: private columns are looked for in all of them.

## The pack

| key | what it is |
|---|---|
| `title` | whose year it is, up to 40 characters |
| `year` | four digits |
| `lang` | `en`, `ru` and `de` have their buttons ready. For another language written in Latin, Cyrillic or Greek letters add `words`; the build prints the list to translate |
| `theme` | the colours: `rose`, `sky`, `mint`, `sun` or `chalk` (light grey and red) |
| `keep_out` | words that must never appear, for example the names in the notes: `["Marta", "Dirk"]`. Optional |
| `cards` | 6 to 10 |

## A card

| key | where it is seen | limit |
|---|---|---|
| `ask` | on the foil and on the back: a question the owner would want answered | 60 characters, no word over 18 |
| `big` | huge, on the front: the answer | 12 characters |
| `say` | under it: one or two short sentences that finish the thought. An open card does not show its question, so `big` and `say` must make sense on their own | 120 characters |
| `picture` | drawn out of letters from this card | one `object`, one `drawing` or one `chart` |
| `rows` | the back: what the answer is made of | 1 to 5; `what` 60 characters, `value` 16 |
| `source` | the back, last line: where it was counted | 170 characters |
| `last` | `true` on the final card: it opens differently | last card only |
| `sensitive` | your own note on why the owner should look twice | optional |
| `owner_said` | the owner's own words of permission | needed when money, people or a hard subject such as illness are mentioned |

Every digit on the front must stand in a row on the back. Numbers written as words ("Thirty") are not checked by the build, so give them a row yourself.

## Proof

Each row says how its value can be found again.

| proof | what the build does |
|---|---|
| `{"file": "notes.md", "quote": "Sold 4 slices"}` | the quote must stand in the file word for word and contain the value |
| `{"file": "notes.md", "quote": "Nine came back", "reads": "Nine"}` | the same, when the file says the number as a word: English, German or Russian, up to twelve |
| `{"file": "till.csv", "count": "days", "where": {"first_order": "tea"}}` | counts the rows. The text after `count` is only a name |
| `{"file": "till.csv", "sum": "cups"}` | also `average`, `median`, `max`, `min` of a column; `max` and `min` work on times and dates too |
| `{"file": "repairs.csv", "max": "out - in"}` | two columns make a new one: days between two dates, minutes between two times. It works in `where` and with every other word here, too |
| `{"file": "till.csv", "most": "first_receipt"}` | the commonest value |
| `{"file": "till.csv", "different": "town"}` | how many different values |
| `{"file": "till.csv", "cell": "cups", "where": {"date": "2026-03-07"}}` | the one cell; `where` must leave exactly one row |
| `{"calc": "48 - 4"}` | arithmetic on the values of other rows of this card |
| `{"calc": "6 * 8", "file": "notes.md", "quote": "8 slices each"}` | the same, with a number taken from a quote |

**Which day, month or place was the record?** Add `by` and `pick`:

| proof | what it gives |
|---|---|
| `{"file": "till.csv", "sum": "cups", "by": "date", "pick": "max"}` | the most cups in one day |
| `{"file": "till.csv", "sum": "cups", "by": "date", "pick": "which max"}` | the day itself; the card may say "7 March" |
| `{"file": "till.csv", "count": "sales", "by": "weekday of date", "pick": "which min"}` | the quietest weekday |

`by` takes a column, or `month of`, `weekday of`, `hour of` a column. `pick` is `max`, `min`, `average`, `median`, `which max` or `which min`. When two share the first place, the build says so.

`where` compares columns with what you give, and all of them must hold: exact words, `"begin*"`, `"*anywhere*"`, `"!not this"`, `">14:21"`, `"<100"`, a range `"2026-08-03..2026-08-11"`, a weekday for a column of dates (`"saturday"`), or a list, which means any of these.

Tables are CSV (comma, semicolon or tab, UTF-8) or a JSON list of records. Dates are read as `2026-03-14` or `14.03.2026`; in a proof always write `2026-03-14`. For any other form, such as `3/14/2026`, make a copy of the table with the dates rewritten. Anything else is quoted as text. A photo, a PDF or a spreadsheet: write what you read into a text or CSV file next to it first and let the owner check it.

Rounding: `12.5` passes when the file gives 12.46, `12` does not pass for 13.

## Pictures

`{"object": "cup"}`: a turning thing made of letters. Choose the thing the fact is about:

`cup` `broken cup` `cake` `bottle` `plant` `cat` `bicycle` `umbrella` `rings` `heart` `star` `moon` `house` `key` `clock` `laptop` `book` `bulb` `envelope` `parcel` `suitcase` `shirt` `coins`

Do not repeat an object. Choose by the story, not by the subject: a late night is a `moon`, an idea is a `bulb`.

`{"drawing": "pictures/tooth.svg"}`: **the thing you need is not in the list, so you draw it.** Write a small SVG into `pictures/` next to `pack.json`. The engine gives it a body, light and movement, and prints it in letters like the others. A logo the owner has as an SVG works, too.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <path d="M50 18C40 8 14 8 14 34c0 16 8 22 11 36 3 13 5 22 11 22 8 0 5-26 14-26s6 26 14 26c6 0 8-9 11-22 3-14 11-20 11-36C86 8 60 8 50 18z" fill="#888"/>
  <circle cx="34" cy="38" r="6" fill="#222"/>
</svg>
```

- One bold, filled silhouette that is clear from across the room. Pick the view everyone knows: a car from the side, scissors open, a fish from the side.
- Three tones are read: the grey that covers most is the body, clearly darker parts are dark details, clearly lighter ones are pale. Two or three details are enough: windows, an eye, a stripe.
- The picture is about 60 letters wide. Nothing thinner than a twentieth of the width, no fine lines, no words, no outlines around shapes, no background rectangle.
- Read: `path` `rect` `circle` `ellipse` `polygon` `polyline` `line`, `g`, `fill`, `stroke`, `transform`. Not read: text, gradients, clips, `use`, `style` sheets. The build says what to change.
- `"body": "flat"` gives a slab instead of a cushion. Take it for things with straight sides: a car, a sign, a phone.
- Always look at it in `stills/`. If a stranger would have to guess, draw it simpler, or tell the story with another thing.

[An example](../examples/freelancer/pictures/cactus.svg) is on the plant card of the freelancer.

`{"chart": "year", "file": "till.csv", "date": "date", "value": "cups", "mark": "2026-03-07"}`: a year of days, denser where there was more. Several lines on one day are added up; without `value` they are counted. `mark` is optional. Dates look like `2026-03-07`.

`{"chart": "day", "file": "receipts.csv", "time": "time", "from": "07:00", "to": "19:00", "mark": ["14:21", "15:08"]}`: one day minute by minute with the gap marked. `value` is optional.

Only shades from 0 to 9 leave the file for a chart; the real figures do not get into the page.

## What the build refuses

Wrong or unproven numbers, invented quotes, e-mails, phones, links, values from columns such as customer name or address, money, people and hard subjects without `owner_said`, words from `keep_out`, texts that are too long to read, emoji and scripts it cannot set, unknown keys. Each refusal names the card and says what to do. Fix the card; do not work around the check.

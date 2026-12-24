#!/usr/bin/env python3
"""Turns pack.json into one offline HTML file of sealed cards. Python 3.9+, standard library only.

    python3 build.py pack.json --list         the facts, recounted, to show to the owner before anything is built
    python3 build.py pack.json [-o out.html]  the page

Every number is counted again from the owner's files. Bad content stops the build with a plain message;
it never produces a broken page. Nothing is sent anywhere.
"""
import argparse, datetime as dt, html, json, re, sys
from pathlib import Path

sys.dont_write_bytecode = True  # leaves nothing behind in the skill folder
from drawing import read as read_drawing
from facts import Bad, check_card, delicate, number, private, table

ENGINE = Path(__file__).resolve().parent.parent / "engine"
THEMES = {  # table = the flat colour everything lies on; ink and paper = the cards; hot = the one accent
    "rose": dict(table="#ffc4e3", ink="#150d13", paper="#ffffff", hot="#e5007d", shade="rgba(70,10,45,.42)", foil="#b9b3ba"),
    "sky": dict(table="#a9d4ff", ink="#0b1220", paper="#ffffff", hot="#0047ff", shade="rgba(8,34,78,.42)", foil="#b2b8c0"),
    "mint": dict(table="#a8ebcf", ink="#0c1a15", paper="#ffffff", hot="#00805a", shade="rgba(6,58,40,.42)", foil="#b1bab6"),
    "sun": dict(table="#ffd23c", ink="#17130a", paper="#ffffff", hot="#e03c00", shade="rgba(84,52,0,.42)", foil="#bcb7aa"),
    "chalk": dict(table="#e4e4e0", ink="#121212", paper="#ffffff", hot="#e5261f", shade="rgba(20,20,20,.36)", foil="#b6b6b4"),
}
MONTHS = {"en": "JFMAMJJASOND", "ru": "ЯФМАМИИАСОНД", "de": "JFMAMJJASOND"}
WORDS = {
    "en": dict(open="Open", back="Back", next="Next", save="Save", all="All cards", one="One by one", of="{n} of {all}"),
    "ru": dict(open="Открыть", back="Назад", next="Дальше", save="Сохранить", all="Все", one="По одной", of="{n} из {all}"),
    "de": dict(open="Öffnen", back="Zurück", next="Weiter", save="Sichern", all="Alle", one="Einzeln", of="{n} von {all}"),
}
LIMITS = dict(ask=60, big=12, say=120, source=170)  # characters; inside them the engine sizes the text to fit
LONGEST = dict(ask=18, big=10, say=30, source=30)  # characters in one word, because words are never cut
ROW = dict(what=60, value=16)
KEYS = {"pack": {"title", "year", "lang", "theme", "words", "files", "keep_out", "cards"},
        "card": {"ask", "big", "say", "picture", "rows", "source", "last", "sensitive", "owner_said"},
        "row": {"what", "value", "proof"}}


def objects():
    source = (ENGINE / "objects.js").read_text(encoding="utf-8").split("const OBJECTS = {")[1]
    return re.findall(r"^    '?([a-z][a-z ]*?)'?: \{", source, re.M)


def chart(p, folder, year):
    """Only shades leave the owner's file: a level 0-9 per day, or a mark per minute. The real values stay out of the page."""
    if p["chart"] == "year":
        values = {}
        for r in table(folder / p["file"]):  # several lines on one day are added up; without "value" they are counted
            if (r[p["date"]] or "").strip():
                n = number(r[p["value"]] or "0") if p.get("value") else (1, 0)
                if n is None:
                    raise ValueError(f"{r[p['value']]!r} is not a number")
                day = dt.date.fromisoformat(r[p["date"]].strip()[:10])
                values[day] = values.get(day, 0) + n[0]
        if not any(d.year == int(year) for d in values):
            raise ValueError(f"no dates in {year}")
        values = {d: v for d, v in values.items() if d.year == int(year)}
        lo, hi, first = min(values.values()), max(values.values()), dt.date(int(year), 1, 1)
        days = [first + dt.timedelta(i) for i in range((dt.date(int(year) + 1, 1, 1) - first).days)]
        levels = "".join(" " if d not in values else str(round((values[d] - lo) / ((hi - lo) or 1) * 9)) for d in days)
        return dict(chart="year", levels=levels, mark=days.index(dt.date.fromisoformat(p["mark"])) if p.get("mark") else -1)
    if p["chart"] == "day":
        minute = lambda s: int(s[:2]) * 60 + int(s[3:5])
        start, end = minute(p["from"]), minute(p["to"])
        marks = [0] * (end - start)
        for r in table(folder / p["file"]):
            m = minute(r[p["time"]]) - start
            if 0 <= m < len(marks):
                marks[m] = min(3, marks[m] + int(r.get(p.get("value"), 1) or 1))
        return {"chart": "day", "from": start // 60, "marks": "".join(map(str, marks)), "gap": [minute(x) - start for x in p["mark"]]}
    raise Bad(f"unknown chart: {p['chart']}")


def words(pack):
    lang, own = pack.get("lang", "en"), pack.get("words", {})
    ready = dict(WORDS[lang], months=MONTHS[lang]) if lang in WORDS else {}
    need = set(WORDS["en"]) | {"months"}
    if set(own) - need:
        raise Bad(f"\"words\" has {', '.join(sorted(set(own) - need))}, the engine knows only {', '.join(sorted(need))}")
    ready.update(own)
    if need - set(ready):
        raise Bad(f"for the language {lang!r} translate the buttons too: add \"words\" with {json.dumps(dict(WORDS['en'], months=MONTHS['en']), ensure_ascii=False)}")
    if len(ready["months"]) != 12 or "{n}" not in ready["of"] or "{all}" not in ready["of"]:
        raise Bad("\"months\" is 12 letters in one string, and \"of\" keeps {n} and {all}")
    for k in ("open", "back", "next", "save", "all", "one"):
        if len(ready[k]) > 11:
            raise Bad(f"the button \"{k}\" is {len(ready[k])} characters, 11 is the most that fits a small phone: {ready[k]!r}")
    return ready


def known_keys(what, got, name):
    if not isinstance(got, dict):
        raise Bad(f"{name} must be an object in {{ }}")
    if set(got) - KEYS[what]:
        raise Bad(f"{name} has unknown {', '.join(map(repr, sorted(set(got) - KEYS[what])))}. It may have: {', '.join(sorted(KEYS[what]))}")


def fits(name, text, most, word=None):
    if not isinstance(text, str) or not text.strip():
        raise Bad(f"{name} is missing (it must be text in quotes)")
    if len(text) > most:
        raise Bad(f"{name} is {len(text)} characters, the most that reads well is {most}: {text!r}")
    long = max((w for w in re.split(r"[\s\-–—/]+", text) if not w[:1].isdigit()), key=len, default="")
    if word and len(long) > word:
        raise Bad(f"{name}: the word {long!r} is {len(long)} letters, longer than {word} makes the whole text small. Use a shorter word or a hyphen")


def check(pack, folder):
    known_keys("pack", pack, "pack.json")
    fits("\"title\"", pack.get("title"), 40)
    if not re.fullmatch(r"\d{4}", str(pack.get("year", ""))):
        raise Bad("\"year\" must be four digits")
    if pack.get("theme", "rose") not in THEMES:
        raise Bad(f"no theme called {pack['theme']!r}. There are: {', '.join(THEMES)}")
    words(pack)
    cards = pack.get("cards")
    if not isinstance(cards, list) or not 6 <= len(cards) <= 10:
        raise Bad(f"a pack holds 6 to 10 cards, this one has {len(cards) if isinstance(cards, list) else 0}")
    known = objects()
    for i, card in enumerate(cards, 1):
        known_keys("card", card, f"card {i}")
        for key, most in LIMITS.items():
            fits(f"card {i}: \"{key}\"", card.get(key), most, LONGEST[key])
        rows = card.get("rows") or []
        if not 1 <= len(rows) <= 5:
            raise Bad(f"card {i} needs 1 to 5 rows on its back, it has {len(rows)}")
        for n, row in enumerate(rows, 1):
            known_keys("row", row, f"card {i}, row {n}")
            fits(f"card {i}, row {n}: \"what\"", row.get("what"), ROW["what"], 24)
            fits(f"card {i}, row {n}: \"value\"", row.get("value"), ROW["value"])
            if not isinstance(row.get("proof"), dict):
                raise Bad(f"card {i}, row {n} ({row['what']!r}) has no \"proof\": say which file it comes from, or leave the fact out")
        p = card.get("picture") or {}
        if "object" in p:
            if p["object"] not in known:
                raise Bad(f"card {i}: no object called {p['object']!r}. Draw it yourself as a simple SVG and use \"drawing\", or take one of: {', '.join(known)}")
        elif "drawing" in p:
            if p.get("body", "soft") not in ("soft", "flat"):
                raise Bad(f"card {i}: the \"body\" of a drawing is \"soft\" or \"flat\"")
            try:
                read_drawing(folder / p["drawing"], p["drawing"])
            except Bad as err:
                raise Bad(f"card {i}: {err}") from None
        elif "chart" not in p:
            raise Bad(f"card {i} has no picture: give it an \"object\", a \"drawing\" or a \"chart\"")
        if any(q.get("last") for q in cards[:-1]):
            raise Bad("\"last\" belongs to the last card only")
    private(pack, folder)
    for i, card in enumerate(cards, 1):
        check_card(i, card, folder)
    return pack


def listing(pack):
    """What the owner reads before saying yes."""
    out = [f"{pack['title']}, {pack['year']}: {len(pack['cards'])} facts, every number counted again from the files", ""]
    for i, c in enumerate(pack["cards"], 1):
        why = delicate(c)
        out += [f"{i}. {c['ask']}", f"   {c['big']}  {c['say']}"]
        for r in c["rows"]:
            p = r["proof"]
            out.append(f"     {r['what']}: {r['value']}   <- " + (p.get("calc") or p["file"] + (f", \"{p['quote']}\"" if "quote" in p else ", counted")))
        if why:
            out.append(f"   {'OWNER SAID YES' if c.get('owner_said') else 'ASK THE OWNER FIRST'} ({why})")
        out.append("")
    return "\n".join(out)


def allowed(pack):
    for i, c in enumerate(pack["cards"], 1):
        why = delicate(c)
        if why and not str(c.get("owner_said", "")).strip():
            raise Bad(f"card {i} touches something private ({why}). Show the owner this card and ask. "
                      f"Only if they say yes, add \"owner_said\": \"their words\". If not, replace the card")


def page(pack):
    lang, theme = pack.get("lang", "en"), THEMES[pack.get("theme", "rose")]
    e = html.escape
    cards = "\n".join(
        '<article class="card"><div class="words"><h2>{}</h2><p>{}</p><p>{}</p><dl>{}</dl><p>{}</p></div></article>'.format(
            e(c["ask"]), e(c["big"]), e(c["say"]), "".join(f"<dt>{e(r['what'])}</dt><dd>{e(r['value'])}</dd>" for r in c["rows"]), e(c["source"]))
        for c in pack["cards"])
    keep = ("ask", "big", "say", "source", "picture", "last")  # proofs, file names and the owner's words stay out of the page
    data = dict(title=pack["title"], year=str(pack["year"]), colors=theme, words=words(pack),
                cards=[dict({k: c[k] for k in keep if k in c}, rows=[[r["what"], r["value"]] for r in c["rows"]]) for c in pack["cards"]])
    fill = dict(lang=lang, title=e(pack["title"]), year=e(str(pack["year"])), table=theme["table"], ink=theme["ink"], cards=cards,
                pack=json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c"),
                css=(ENGINE / "engine.css").read_text(encoding="utf-8").replace("var(--foil)", theme["foil"]).replace(
                    "var(--shadow)", f"calc(var(--w)*.02) calc(var(--w)*.05) calc(var(--w)*.085) calc(var(--w)*-.02) {theme['shade']}"),
                objects=(ENGINE / "objects.js").read_text(encoding="utf-8"), engine=(ENGINE / "engine.js").read_text(encoding="utf-8"))
    return re.sub(r"\{\{(\w+)\}\}", lambda m: fill[m.group(1)], (ENGINE / "page.html").read_text(encoding="utf-8"))


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("pack", type=Path)
    a.add_argument("-o", "--out", type=Path)
    a.add_argument("--list", action="store_true", help="print the facts for the owner and build nothing")
    a = a.parse_args()
    folder = a.pack.resolve().parent
    try:
        pack = check(json.loads(a.pack.read_text(encoding="utf-8-sig")), folder)
        if a.list:
            print(listing(pack))
            return
        allowed(pack)
        for i, card in enumerate(pack["cards"], 1):
            if "drawing" in card["picture"]:
                p = card["picture"]
                card["picture"] = dict(cells=read_drawing(folder / p["drawing"], p["drawing"]), soft=p.get("body", "soft") == "soft")
            if "chart" in card["picture"]:
                try:
                    card["picture"] = chart(card["picture"], folder, pack["year"])
                except KeyError as err:
                    raise Bad(f"card {i}: the chart needs {err}, which is not in the picture or not a column of the file") from None
                except ValueError as err:
                    raise Bad(f"card {i}: the chart cannot read its file: {err}. Dates look like 2026-03-07, times like 14:21") from None
        out = a.out or a.pack.with_name("pack.html")
        out.write_text(page(pack), encoding="utf-8")
    except json.JSONDecodeError as err:
        sys.exit(f"Not built. {a.pack.name} is not valid JSON: line {err.lineno}, {err.msg}")
    except (Bad, OSError) as err:
        sys.exit(f"Not built. {err}")
    print(f"{out}  {out.stat().st_size // 1024} KB, {len(pack['cards'])} cards")


if __name__ == "__main__":
    main()

"""Recounts every number of a pack from the owner's own files, and keeps private things out. Used by build.py."""
import ast, csv, datetime as dt, io, json, operator, re, statistics, unicodedata
from collections import Counter, defaultdict

GAPS = " \u00a0\u2009\u202f"  # spaces people put inside long numbers
NUMBER = re.compile(rf"\d+(?:[{GAPS}.,'’:]\d+)*")
MONEY = re.compile(r"[€$£₽¥₴₺₹]|\b(revenue|turnover|profit|margin|salar\w+|wage\w*|invoice\w*|debt|rent|cents?|euros?|dollars?|usd|eur|gbp|chf|mdl|umsatz|gewinn|gehalt|miete)\b|рубл|копе[ей]|выруч|прибыл|марж|зарплат|долг|аренд", re.I)
PEOPLE = re.compile(r"\b(customers?|clients?|regulars?|guests?|staff|team|employees?|colleagues?|hired|fired|people who work|kids?|child\w*|school\w*|famil\w+|kinder\w*|schul\w+|kund\w+|gäste|mitarbeiter\w*|team)\b|клиент|покупател|гост[ьией]|сотрудник|ребен|ребён|\bдет[ияе]|школ|семь[яие]|коллег|команд", re.I)
HARD = re.compile(r"\b(burn-?out|ill|sick\w*|illness|hospital|died|death|funeral|divorce\w*|krank\w*|gestorben|scheidung)\b|болез|болел|больниц|умер|похорон|развод|выгоран", re.I)
CONTACT = re.compile(r"[\w.+-]+@[\w-]+\.\w+|\+\d[\d ()/-]{7,}\d|(?<![\d.,])0\d[\d ()/-]{6,}\d|\bhttps?://|\bwww\.", re.I)
PERSON_COLUMN = re.compile(r"customer|client|buyer|guest|e-?mail|phone|address|surname|(first|last|full|billing|shipping).?name|kunde|telefon|adresse|клиент|покупател|фамил|телефон|адрес|почт", re.I)


class Bad(Exception):
    """Content that must not become a page. The message is for the person or agent who wrote it."""


def iso(cell):
    """14.03.2026 is read as 2026-03-14. Dates with slashes stay as they are: 3/4 is March in one country and April in another."""
    m = re.fullmatch(r"\s*(\d{1,2})\.(\d{1,2})\.(\d{4})(\s.*)?", cell or "")
    return f"{m[3]}-{int(m[2]):02}-{int(m[1]):02}{m[4] or ''}" if m else cell


def table(path):
    if not path.is_file():
        raise Bad(f"file not found: {path.name}")
    try:
        text = path.read_text(encoding="utf-8-sig")
    except UnicodeDecodeError:
        raise Bad(f"{path.name} is not saved as UTF-8. Save it again as \"CSV UTF-8\"") from None
    if path.suffix.lower() == ".json":
        rows = json.loads(text)
        if not isinstance(rows, list) or not all(isinstance(r, dict) for r in rows):
            raise Bad(f"{path.name} must be a list of records to count from it; quote it instead")
        return [{k: "" if v is None else iso(str(v)) for k, v in r.items()} for r in rows]
    head = text.split("\n", 1)[0]
    return [{k: iso(v) if isinstance(v, str) else v for k, v in r.items()} for r in csv.DictReader(io.StringIO(text, newline=""), delimiter=max(",;\t|", key=head.count))]


def number(text):
    """1,234.5 and 1 234,5 and 1.234,5 are the same number. Returns it with how many decimals are shown."""
    m = NUMBER.search(str(text))
    if not m:
        return None
    s = re.sub(rf"[{GAPS}'’]", "", m.group())
    if "," in s and "." in s:
        s = s.replace("," if s.rfind(".") > s.rfind(",") else ".", "")
    elif re.fullmatch(r"\d{1,3}([.,]\d{3})+", s):
        s = re.sub(r"[.,]", "", s)
    s = s.replace(",", ".")
    try:
        return float(s), len(s.split(".")[1]) if "." in s else 0
    except ValueError:
        return None


def tokens(text):
    """Whole numbers inside a text, so that 7 March meets 2026-03-07 and 7:04 meets 07:04."""
    return {int(d) for d in re.findall(r"\d+", re.sub(rf"(?<=\d)[{GAPS},.'’](?=\d{{3}}(?!\d))", "", str(text)))}


WEEK = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
DAY_NAMES = ("mon пон", "tue die вто вт", "wed mit сре", "thu don чет", "fri fre пят", "sat sam суб", "sun son вос")
MONTH_NAMES = ("jan янв", "feb фев", "mar mär mrz мар", "apr апр", "may mai май мая мае", "jun июн", "jul июл", "aug авг", "sep сен", "oct okt окт", "nov ноя", "dec dez дек")
CLOCK = re.compile(r"\d?\d:\d\d(:\d\d)?")


def order(text):
    """Something that sorts: a number, a clock time or an ISO date. None if it is neither."""
    text = text.strip()
    if CLOCK.fullmatch(text):
        return text.zfill(5 if text.count(":") == 1 else 8)
    if re.fullmatch(r"\d{4}-\d\d-\d\d.*", text):
        return text
    n = number(text)
    return n and n[0] * (-1 if text.startswith("-") else 1)


def matches(cell, want):
    """exact words · begin* · *anywhere* · !not · >after · <before · from..to · saturday (in a column of ISO dates) · a list means any of them"""
    if isinstance(want, list):
        return any(matches(cell, w) for w in want)
    if str(want)[:1] in "<>" and str(want):
        a, b = order(cell), order(str(want)[1:])
        if a is None or type(a) is not type(b):
            return False
        return a > b if want[0] == ">" else a < b
    if str(want).lower() in WEEK and re.match(r"\d{4}-\d\d-\d\d", cell.strip()):
        return WEEK[dt.date.fromisoformat(cell.strip()[:10]).weekday()] == want.lower()
    span = re.fullmatch(r"(\S+)\.\.(\S+)", str(want))
    if span:
        a, x, b = order(span[1]), order(cell[:10] if re.match(r"\d{4}-\d\d-\d\d", cell.strip()) else cell), order(span[2])
        return type(a) is type(x) is type(b) and x is not None and a <= x <= b
    cell, want = cell.strip().lower(), str(want).strip().lower()
    if want.startswith("!"):
        return not matches(cell, want[1:])
    if want.startswith("*") and want.endswith("*") and len(want) > 2:
        return want[1:-1] in cell
    return cell.startswith(want[:-1]) if want.endswith("*") else cell == want


def work_out(sum_text, known):
    ops = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}

    def run(n):
        if isinstance(n, ast.BinOp) and type(n.op) in ops:
            return ops[type(n.op)](run(n.left), run(n.right))
        if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)):
            if n.value not in known and n.value not in (7, 12, 24, 60, 100, 365):
                raise Bad(f"\"{sum_text}\" uses {n.value}, which is neither the value of another row on this card nor in the quote")
            return n.value
        raise Bad(f"\"{sum_text}\" may only use numbers and + - * /")
    try:
        return run(ast.parse(sum_text, mode="eval").body)
    except (SyntaxError, ZeroDivisionError):
        raise Bad(f"\"{sum_text}\" cannot be worked out") from None


def named(text, names):
    """Which month or weekday a text names, 1 based, or 0. English, German and Russian."""
    for word in re.findall(r"[^\W\d_]{3,}", text.lower()):
        for i, known in enumerate(names, 1):
            if any(word.startswith(k) for k in known.split()):
                return i
    return 0


def part(cell, what):
    """The month, weekday or hour a cell belongs to."""
    cell = cell.strip()
    if what == "hour" and CLOCK.fullmatch(cell[-8:].strip() if len(cell) > 8 else cell):
        return str(int((cell[-8:] if len(cell) > 8 else cell).split(":")[0]))
    if what != "hour" and re.match(r"\d{4}-\d\d-\d\d", cell):
        day = dt.date.fromisoformat(cell[:10])
        return cell[:7] if what == "month" else WEEK[day.weekday()]
    raise Bad(f"cannot take the {what} out of {cell!r}. Dates look like 2026-03-07, times like 14:21")


HOW = ("count", "sum", "average", "median", "max", "min", "most", "different", "cell")


COUNT_WORDS = [w.split() for w in ("zero no none nobody null kein keine keiner niemand ноль никто никого нет", "one a an once single ein eine einen einer eins einmal один одна одно одну однажды", "two twice both zwei zweimal beide два две дважды двое оба",
    "three drei три трое трижды", "four vier четыре четверо", "five fünf пять", "six sechs шесть", "seven sieben семь", "eight acht восемь", "nine neun девять", "ten zehn десять", "eleven elf одиннадцать", "twelve dozen zwölf dutzend двенадцать дюжина")]


def spelled(word):
    """The number a word stands for, or None."""
    return next((n for n, words in enumerate(COUNT_WORDS) if word.strip().lower() in words), None)


def between(rows, column):
    """"out - in" is a column of its own: days between two dates, or minutes between two times."""
    a, b = (c.strip() for c in column.split(" - "))
    out = []
    for r in rows:
        x, y = (r[a] or "").strip(), (r[b] or "").strip()
        if not x or not y:
            out.append("")
        elif CLOCK.fullmatch(x) and CLOCK.fullmatch(y):
            minutes = lambda t: int(t.split(":")[0]) * 60 + int(t.split(":")[1])
            out.append(str(minutes(x) - minutes(y)))
        elif all(re.match(r"\d{4}-\d\d-\d\d", t) for t in (x, y)):
            out.append(str((dt.date.fromisoformat(x[:10]) - dt.date.fromisoformat(y[:10])).days))
        else:
            raise Bad(f"\"{column}\" needs two dates or two times, it finds {x!r} and {y!r}")
    return [{**r, column: v} for r, v in zip(rows, out)]


def measure(how, column, rows, name):
    if how == "count":
        return len(rows)
    cells = [r[column].strip() for r in rows if (r[column] or "").strip()]
    if not cells:
        raise Bad(f"{name}: nothing in \"{column}\" for this proof")
    if how == "most":
        top = Counter(cells).most_common(2)
        if len(top) > 1 and top[0][1] == top[1][1]:
            raise Bad(f"{name}: {top[0][0]!r} and {top[1][0]!r} are equally common in \"{column}\", so neither is the commonest")
        return top[0][0]
    if how == "different":
        return len(set(cells))
    if how == "cell":
        if len(cells) != 1:
            raise Bad(f"{name}: \"cell\" needs exactly one row, this \"where\" finds {len(cells)}")
        return cells[0]
    if how in ("max", "min") and all(CLOCK.fullmatch(c) or re.fullmatch(r"\d{4}-\d\d-\d\d", c) for c in cells):
        return {"max": max, "min": min}[how](cells, key=order)
    values = [number(c) for c in cells]
    if None in values:
        raise Bad(f"{name}: \"{column}\" holds something that is not a number: {cells[values.index(None)]!r}")
    values = [v[0] * (-1 if c.startswith("-") else 1) for v, c in zip(values, cells)]
    return {"sum": sum, "average": statistics.fmean, "median": statistics.median, "max": max, "min": min}[how](values)


def recount(proof, folder, known):
    """What the owner's file really says. Returns a number or a text."""
    if "calc" in proof:
        if "quote" in proof:
            recount({k: v for k, v in proof.items() if k != "calc"}, folder, known)
            known = known | {n[0] for n in map(number, re.findall(r"\d[\d.,]*", proof["quote"])) if n}
        return work_out(proof["calc"], known)
    if "file" not in proof:
        raise Bad("a proof needs a \"file\" or a \"calc\"")
    path = folder / proof["file"]
    if "quote" in proof:
        if not path.is_file():
            raise Bad(f"file not found: {proof['file']}")
        flat = lambda t: re.sub(r"\s+", " ", t)
        if flat(proof["quote"]) not in flat(path.read_text(encoding="utf-8-sig")):
            raise Bad(f"{proof['file']} does not contain the words \"{proof['quote']}\"")
        return proof["quote"]
    rows, where = table(path), proof.get("where", {})
    how = next((k for k in HOW if k in proof), None)
    if not how:
        raise Bad(f"a proof from a table needs one of: {', '.join(HOW)}")
    for c in {proof[how], *where} if rows else ():
        if isinstance(c, str) and " - " in c and c not in rows[0] and all(p.strip() in rows[0] for p in c.split(" - ", 1)):
            rows = between(rows, c)
    by = re.fullmatch(r"(?:(month|weekday|hour) of )?(.+)", proof["by"]) if proof.get("by") else None
    for c in [*where, *([proof[how]] if how != "count" else []), *([by[2]] if by else [])]:
        if not rows or c not in rows[0]:
            raise Bad(f"{path.name} has no column \"{c}\". It has: {', '.join(rows[0]) if rows else 'no rows'}")
    rows = [r for r in rows if all(matches(r[c] or "", w) for c, w in where.items())]
    if not by:
        return measure(how, proof[how], rows, path.name)
    groups, pick = defaultdict(list), proof.get("pick")
    for r in rows:
        if (r[by[2]] or "").strip():
            groups[part(r[by[2]], by[1]) if by[1] else r[by[2]].strip()].append(r)
    if not groups:
        raise Bad(f"{path.name}: nothing to group by \"{proof['by']}\"")
    totals = {k: measure(how, proof[how], g, path.name) for k, g in groups.items()}
    if pick in ("which max", "which min"):
        best = (max if pick == "which max" else min)(totals.values())
        first = [k for k, v in totals.items() if v == best]
        if len(first) > 1:
            raise Bad(f"{path.name}: {len(first)} share the first place ({', '.join(first[:4])}), so none of them is \"the\" one")
        return first[0]
    if pick in ("max", "min", "average", "median"):
        return {"max": max, "min": min, "average": statistics.fmean, "median": statistics.median}[pick](totals.values())
    raise Bad("a proof with \"by\" needs \"pick\": max, min, average, median, which max or which min")


def agrees(value, found, proof):
    if "quote" in proof and "calc" not in proof:
        if not tokens(value):
            return value.lower() in found.lower()
        if "reads" in proof:  # the word in the quote that means the number: nine for 9
            word = str(proof["reads"]).lower()
            if not re.search(rf"(?<!\w){re.escape(word)}(?!\w)", found.lower()):
                return False
            if spelled(word) is None:
                raise Bad(f"\"reads\": {proof['reads']!r} is not a number word the build knows (English, German and Russian, up to twelve; \"a\" counts as one). Quote a place with digits, or ask the owner and write their answer into the notes with digits")
            return bool(number(value)) and number(value)[0] == spelled(word)
        return tokens(value) <= tokens(found)
    if isinstance(found, str):
        if CLOCK.fullmatch(found):
            return tokens(value) == tokens(found)
        if found in WEEK:
            return named(value, DAY_NAMES) == WEEK.index(found) + 1
        if re.match(r"\d{4}-\d\d", found):  # the card may say 7 March for 2026-03-07, but not another day or month
            y, m, d = int(found[:4]), int(found[5:7]), int(found[8:10] or 0)
            month, digits = named(value, MONTH_NAMES), tokens(value)
            return month in (0, m) and bool(digits or month) and digits <= {y, m, d} and (not d or d in digits)
        if not number(found):
            return found.strip().lower() == value.strip().lower()
    shown = number(value)
    found = number(found)[0] if isinstance(found, str) else found
    return bool(shown) and abs(abs(found) - shown[0]) <= .5 * 10 ** -shown[1] + 1e-9


def check_card(i, card, folder):
    rows = card["rows"]
    known = {n[0] for n in (number(r["value"]) for r in rows) if n}
    for r in rows:
        where = f"card {i}, \"{r['what']}\""
        try:
            own = {n[0] for n in [number(r["value"])] if n} if "calc" in r["proof"] else set()
            others = known - own | {n[0] for q in rows if q is not r for n in [number(q["value"])] if n}
            found = recount(r["proof"], folder, others)
            fine = agrees(r["value"], found, r["proof"])
        except Bad as err:
            raise Bad(f"{where}: {err}") from None
        if not fine:
            shown = f"{found:g}" if isinstance(found, float) else found
            raise Bad(f"{where} says {r['value']!r}, but the file gives {shown!r}")
        extra = tokens(r["what"]) - tokens(json.dumps(r["proof"], ensure_ascii=False)) - tokens(r["value"])
        if extra:
            raise Bad(f"{where}: {', '.join(map(str, sorted(extra)))} is not in its proof")
    backed = set().union(*(tokens(r["what"]) | tokens(r["value"]) for r in rows))
    for key in ("ask", "big", "say"):
        for n in sorted(tokens(card[key]) - backed):
            raise Bad(f"card {i}: \"{key}\" says {n}, and no row on its back shows it")
    files = {r["proof"]["file"] for r in rows if "file" in r["proof"]}
    known = backed.union(*(tokens((folder / f).read_text(encoding="utf-8-sig")) for f in files)) if files else backed
    for n in sorted(tokens(card["source"]) - known):
        raise Bad(f"card {i}: \"source\" says {n}, which is not in {' or '.join(sorted(files)) or 'its rows'}")


def texts(card):
    return [card["ask"], card["big"], card["say"], card["source"], *(r["what"] for r in card["rows"]), *(r["value"] for r in card["rows"])]


def delicate(card):
    """Why this card needs the owner's yes before anyone else sees it."""
    text, why = " · ".join(texts(card)), []
    for label, pattern in (("money", MONEY), ("people", PEOPLE), ("a hard subject", HARD)):
        m = pattern.search(text)
        if m:
            why.append(f"{label}: \"{m.group().strip()}\"")
    if card.get("sensitive"):
        why.append(str(card["sensitive"]))
    return ", ".join(why)


def private(pack, folder):
    """Contacts never pass; neither does anything from a column of customers, addresses, phones, or from "keep_out"."""
    names = {str(n).strip().lower(): "keep_out" for n in pack.get("keep_out", []) if str(n).strip()}
    used = set(pack.get("files", [])) | {r["proof"]["file"] for c in pack["cards"] for r in c["rows"] if "file" in r["proof"]}
    for f in sorted(used):
        path = folder / f
        if path.suffix.lower() in (".csv", ".tsv", ".json") and path.is_file():
            try:
                rows = table(path)
            except (Bad, ValueError):
                continue
            for column in rows[0] if rows else []:
                if column and PERSON_COLUMN.search(column):
                    names.update({(r[column] or "").strip().lower(): column for r in rows if len((r[column] or "").strip()) > 3 and not (r[column] or "").strip().isdigit()})
    for i, card in enumerate([dict(ask=pack["title"], big="", say="", source="", rows=[]), *pack["cards"]]):
        for text in texts(card):
            m = CONTACT.search(text)
            if m:
                raise Bad(f"card {i}: contacts and links stay out of a pack, found {m.group()!r}")
            low = text.lower()
            for name, column in names.items():
                if re.search(rf"(?<!\w){re.escape(name)}(?!\w)", low):
                    raise Bad(f"card {i} repeats a word from \"keep_out\". Tell the story without it" if column == "keep_out" else f"card {i} repeats a value of the private column \"{column}\". Tell the story without it")
            for ch in text:
                if unicodedata.category(ch) in ("So", "Cs", "Cc") or ord(ch) > 0xFFFF:
                    raise Bad(f"card {i}: the sign {ch!r} cannot be printed, use plain words")
                if ch.isalpha() and not unicodedata.name(ch, "").startswith(("LATIN", "CYRILLIC", "GREEK", "FEMININE", "MASCULINE", "MICRO")):
                    raise Bad(f"card {i}: {ch!r} is in a script the engine cannot set yet (Latin, Cyrillic and Greek work)")

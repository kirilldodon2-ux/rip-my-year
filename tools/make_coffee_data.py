#!/usr/bin/env python3
"""Invents a small coffee shop's year. Same seed, same files. Nothing here belongs to a real shop."""
import csv, datetime as dt, random
from pathlib import Path

out = Path(__file__).resolve().parent.parent / "skills/unwrap-my-year/examples/coffee-shop/data"
r = random.Random(2026)
FIRST = "flat white + cinnamon bun"
OTHER = ["flat white", "filter", "cappuccino + croissant", "espresso", "oat latte", "two filters", "tea"]
closed = {dt.date(2026, 4, 5), dt.date(2026, 5, 1)}
weekday = [176, 182, 188, 196, 224, 241, 0]          # closed on Sundays

days = []
day = dt.date(2026, 1, 5)
while day <= dt.date(2026, 12, 19):
    if day.weekday() != 6 and day not in closed:
        season = 1 + .13 * (day.month in (11, 12)) - .16 * (day.month in (7, 8))
        cups = round(weekday[day.weekday()] * season * r.uniform(.84, 1.14))
        same = r.random() < .72
        first = "07:04" if same and r.random() < .7 else f"07:{r.randint(1, 14):02d}"
        order = FIRST if same else r.choice(OTHER)
        gap = r.randint(6, 24)
        start = dt.datetime.combine(day, dt.time(13, 40)) + dt.timedelta(minutes=r.randint(0, 80))
        days.append([day, first, order, cups, start.strftime("%H:%M"), gap])
    day += dt.timedelta(days=1)

for d in days:
    if d[0] == dt.date(2026, 3, 7):  d[3] = 388            # rain, and the library lost its heating
    if d[0] == dt.date(2026, 7, 14): d[4], d[5] = "14:21", 47
    if d[0] == dt.date(2026, 9, 12): d[3] = 109            # shut at noon

# one whole day, receipt by receipt: the quietest one
t, receipts = dt.datetime(2026, 7, 14, 7, 4), []
end = dt.datetime(2026, 7, 14, 18, 56)
gap_a, gap_b = dt.datetime(2026, 7, 14, 14, 21), dt.datetime(2026, 7, 14, 15, 8)
while t < end:
    if not gap_a < t < gap_b: receipts.append(t)
    rush = 2.9 if t.hour in (7, 8, 9) else 3.6 if t.hour in (12, 13) else 7
    t += dt.timedelta(minutes=max(1, min(14, round(r.expovariate(1 / rush)))))
receipts = sorted(set(receipts) | {gap_a, gap_b})
cups = [r.choice([1, 1, 1, 2]) for _ in receipts]
with open(out / "receipts-2026-07-14.csv", "w", newline="") as f:
    w = csv.writer(f, lineterminator="\n"); w.writerow(["receipt", "time", "cups"])
    for i, x in enumerate(receipts): w.writerow([18841 + i, x.strftime("%H:%M"), cups[i]])
for d in days:
    if d[0] == dt.date(2026, 7, 14): d[1], d[2], d[3] = "07:04", FIRST, sum(cups)

with open(out / "till-days-2026.csv", "w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["date", "first_receipt", "first_order", "cups", "longest_gap_from", "longest_gap_min"])
    w.writerows(days)


(out / "notes-2026.md").write_text("""# Pigeon Hour, the notebook by the till, 2026

We unlock at 7:00, every day but the holidays.

## Broken cups
Tally on the wall: 31 since January. 30 were us. One was a dog, 3 June, tail.
Worst week: the first week of December, 5 cups.

## Left behind
Umbrellas: 23. Nine came back for theirs. The other 14 went home with whoever got caught in the rain.
Also one ukulele. Nobody has asked.

## Cake
Beetroot cake, 26 January to 14 February. Baked 6 of them, 8 slices each. Sold 4 slices.
Staff ate the rest. Staff did not want to.

## Days worth remembering
7 March, Saturday. Rain all day and the heating in the library broke. The whole reading room moved in with us.
14 July, Tuesday. 31 degrees. Dead quiet after two. We cleaned the grinder twice.
12 September, Saturday. Closed at noon for the wedding of two regulars. They met in our queue in February.
Asked them both: yes, tell everyone.
""", encoding="utf-8")

# the facts, counted
same = [d for d in days if d[2] == FIRST]
from collections import Counter
print("days open", len(days), "| same first order", len(same), "| commonest first minute", Counter(d[1] for d in days).most_common(2))
print("best day", max(days, key=lambda d: d[3])[:4], "| second", sorted(d[3] for d in days)[-2])
sat = [d[3] for d in days if d[0].weekday() == 5 and d[0] != dt.date(2026, 3, 7)]
print("usual Saturday", sorted(sat)[len(sat) // 2], "| cups", sum(d[3] for d in days))
print("longest gap", max(days, key=lambda d: d[5]), "| median gap", sorted(d[5] for d in days)[len(days) // 2], "| second", sorted(d[5] for d in days)[-2])
g = [(b - a).seconds // 60 for a, b in zip(receipts, receipts[1:])]; print("receipts that day", len(receipts), "| longest gap from receipts", max(g))

"""Invents a year of a one-person translation desk. Nobody and nothing here is real. Same numbers on every run."""
import csv, datetime as dt, random
from pathlib import Path
r = random.Random(11); out = Path(__file__).resolve().parent.parent / "skills/unwrap-my-year/examples/freelancer/data"; out.mkdir(parents=True, exist_ok=True)
def write(name, head, rows):
    with open(out / name, "w", newline="", encoding="utf-8") as f: w = csv.writer(f); w.writerow(head); w.writerows(rows)

day, last = dt.date(2026, 1, 5), dt.date(2026, 12, 20); sundays = [day + dt.timedelta(i) for i in range((last - day).days + 1) if (day + dt.timedelta(i)).weekday() == 6]
busy = set(r.sample([d for d in sundays if d not in (dt.date(2026, 8, 9), dt.date(2026, 6, 14))], 29)) | {dt.date(2026, 8, 9), dt.date(2026, 6, 14)}; away = [dt.date(2026, 8, 3) + dt.timedelta(i) for i in range(9)]; shut = {dt.date(2026, 8, 3), dt.date(2026, 8, 8)}
hours = []
while day <= last:
    works = day in busy if day.weekday() == 6 else day not in shut if day in away else r.random() < (.62 if day.weekday() == 5 else .95)
    if works:
        rush = 2.4 if day.month in (6, 11) else 0; h = r.choice([2, 2.5, 3, 3.5, 4, 4.5]) if day in away or day.weekday() >= 5 else round((r.gauss(6.6, 1.3) + r.random() * rush) * 2) / 2
        hours.append([day, 14.5 if day == dt.date(2026, 6, 14) else max(1.5, min(12.5, h))])
    day += dt.timedelta(1)
write("hours-2026.csv", ["date", "hours"], hours)

jobs = [[d, r.choice(["menu", "museum label", "brochure", "manual", "letter", "website"]), "5 min", m] for d, m in zip(sorted(r.sample([h[0] for h in hours], 41)), [220, 12] + [r.choice([15, 20, 25, 30, 35, 35, 40, 45, 55, 70, 90, 110]) for _ in range(39)])]
r.shuffle(jobs); jobs += [[r.choice(hours)[0], r.choice(["menu", "museum label", "brochure", "manual", "letter", "website"]), r.choice(["1 day", "2 days", "half a day"]), r.randrange(90, 1400, 5)] for _ in range(96)]; jobs.sort(key=lambda j: j[0]); write("jobs-2026.csv", ["date", "job", "asked_as", "took_min"], jobs)

names = ["brochure_v1", "brochure_v2", "brochure_v3", "brochure_v4", "brochure_final_v5"] + [f"brochure_{'final_' * (1 + (i > 8) + (i > 14))}v{i}" for i in range(6, 18)]
write("files-2026.csv", ["name", "saved"], [[n + ".docx", dt.date(2026, 4, 13) + dt.timedelta(i * 2 + r.randrange(2))] for i, n in enumerate(names)] + [[f"menu_spring_v{i}.docx", dt.date(2026, 3, i * 3)] for i in range(1, 5)])

mails = ["Sure!"] * 214 + ["No"] * 3 + r.choices(["Hello", "Thank you", "Quick question", "Attached", "Good morning", "Sorry", "Just checking"], [180, 150, 90, 190, 140, 60, 45], k=1095); r.shuffle(mails)
write("sent-mail-2026.csv", ["date", "first_words"], [[d, m] for d, m in zip(sorted(r.choices([h[0] for h in hours], k=len(mails))), mails)])

clients = ["Lindqvist Museum", "Bistro Ampersand", "Harbour Press", "Otto Fennel", "Pump and Valve Works", "Clara Winterbottom"]
inv = [[f"26-{i:03}", r.choice(clients), dt.date(2026, 1, 9) + dt.timedelta(i * 5), d, r.randrange(80, 2400, 10)] for i, d in enumerate([0, 0, 0] + [r.randrange(4, 40) for _ in range(57)], 1)]; r.shuffle(inv); inv[17][3] = 94
write("invoices-2026.csv", ["number", "client", "sent", "days_to_pay", "amount"], sorted(inv))

(out / "notes-2026.md").write_text("""# The Comma Desk, things I wrote down in 2026

- If anyone asks how many Sundays I worked, I would say 4.
- Brochure: the client printed v3. After v17.
- 9 days by the sea, 3 to 11 August. The laptop came too. Swam every morning.
- Bought 4 plants for the desk. In December one is alive. There is also a cactus, but the cactus is plastic.
- The slowest invoice was for a two-line text. I sent 5 reminders. The last reminder was longer than the text.
- 2 November: first day at the new desk. A room of my own, one key, after 6 years at the kitchen table. The walk there takes 9 minutes.
""", encoding="utf-8")
days = sorted(d for *_, d, _ in inv); five = sorted(j[3] for j in jobs if j[2] == "5 min")
print("days", len(hours), "sundays", sum(h[0].weekday() == 6 for h in hours), "longest", max(hours, key=lambda h: h[1]), "second", sorted(h[1] for h in hours)[-2], "| sea", [h for h in hours if h[0] in away].__len__(), sum(h[1] for h in hours if h[0] in away))
print("five", len(five), five[0], five[len(five) // 2], five[-2:], "| pay", days[-2:], days[len(days) // 2], days.count(0), len(days), "| mails", len(mails), "| final", sum("final" in n for n in names))

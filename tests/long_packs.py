"""Writes three packs with the longest texts the build lets through, in English, Russian and German, for texts.cjs.  python3 tests/long_packs.py <folder>"""
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent / "skills/unwrap-my-year"
sys.path.insert(0, str(ROOT / "scripts"))
import build

TEXTS = {
 "en": {
  "title": "The longest name a small shop could have",
  "ask": [
   "Which misunderstanding took us the whole of the long summer?",
   "Who photographed it so extraordinarily?",
   "What did the extraordinarily shy neighbours borrow twice?"
  ],
  "big": [
   "1,234,567.89",
   "12 September",
   "Watermelon"
  ],
  "say": "cups were counted by the unbelievably patient people behind the counter, who wrote them down every evening of the year.",
  "what": "Interchangeable cardboard umbrellas collected by the owners",
  "value": "September, 2026",
  "source": "Counted from the till, the notebook and the receipts, every evening between January and December, by people who never once complained about the counting, or the pencil."
 },
 "ru": {
  "title": "Самое длинное название маленькой пекарни",
  "ask": [
   "Почему высокопоставленный голубь жил у нас до конца августа?",
   "Кто сфотографировался с каждым зонтом?",
   "Что соседи одалживали чаще всего и ни разу не возвращали нам"
  ],
  "big": [
   "1 234 567,89",
   "12 сентября",
   "Щавелевый"
  ],
  "say": "чашек пересчитали невозмутимые люди за стойкой, которые каждый вечер записывали всё в тетрадь и ни разу не пожаловались",
  "what": "Взаимозаменяемые бумажные зонты, которые забрали хозяева",
  "value": "Сентябрь, 2026",
  "source": "Посчитано по кассе, по тетради и по чекам, каждый вечер с января по декабрь, людьми, которые ни разу не пожаловались ни на подсчёты, ни на чужой почерк в тетради."
 },
 "de": {
  "title": "Der längste Name für eine Bäckerei am Or",
  "ask": [
   "Welche Straßenbahn-Linie hat uns im Sommer so oft geweckt?",
   "Wer hat Streichholzschacht so oft vergessen?",
   "Warum blieb Regenschirm-Ständer Nr. zwei stets leer"
  ],
  "big": [
   "1.234.567,89",
   "10 Übungen",
   "48 Milchkühe"
  ],
  "say": "Tassen zählten die Menschen hinter der Theke, jeden Abend, mit Bleistift, und niemand hat sich je darüber beschwert.",
  "what": "Regenschirme aus Wellpappe, abgeholt von ihren Besitzern",
  "value": "September, 2026",
  "source": "Gezählt aus der Kasse, dem Notizbuch und den Belegen, jeden Abend zwischen Januar und Dezember, von Menschen, die sich nie über das Zählen beschwert haben."
 }
}
THINGS = list(build.objects())

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
build.check_card = lambda *a: None  # only the setting of the text is tested here, there are no files behind it
for lang, t in TEXTS.items():
    cards = [dict(ask=t["ask"][i % 3], big=t["big"][i % 3], say=t["say"], source=t["source"], picture={"object": THINGS[i]}, rows=[dict(what=t["what"], value=t["value"], proof={"calc": "1"})] * (2 + i % 4)) for i in range(8)]
    pack = build.check(dict(title=t["title"], year="2026", lang=lang, theme="sky", cards=cards), out)
    (out / f"{lang}.html").write_text(build.page(pack), encoding="utf-8"); print(out / f"{lang}.html")

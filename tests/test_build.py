"""The build must refuse bad content, and say why in words a person understands.  python3 tests/test_build.py"""
import copy, json, shutil, sys, tempfile, unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent / "skills/unwrap-my-year"
sys.path.insert(0, str(ROOT / "scripts"))
import build, facts

GOOD = json.loads((ROOT / "examples/coffee-shop/pack.json").read_text(encoding="utf-8"))


class Refuses(unittest.TestCase):
    def setUp(self):
        self.dir = Path(tempfile.mkdtemp()); shutil.copytree(ROOT / "examples/coffee-shop/data", self.dir / "data"); self.pack = copy.deepcopy(GOOD)

    def tearDown(self):
        shutil.rmtree(self.dir)

    def no(self, *said):
        with self.assertRaises(facts.Bad) as e:
            build.check(self.pack, self.dir); build.allowed(self.pack)
        for s in said:
            self.assertIn(s, str(e.exception))

    def card(self, i=0):
        return self.pack["cards"][i]

    def test_the_example_passes(self):
        build.check(self.pack, self.dir); build.allowed(self.pack)

    def test_wrong_number(self):
        self.card()["rows"][1]["value"] = "231"; self.card()["say"] = "The same order on 231 mornings."; self.no("'231'", "the file gives 230")

    def test_wrong_time_and_wrong_day(self):
        self.card()["rows"][2]["value"] = "7:05"; self.no("the file gives '07:04'")

    def test_the_right_day_in_the_wrong_month(self):
        self.assertTrue(facts.agrees("7 March", "2026-03-07", {})); self.assertTrue(facts.agrees("7. März", "2026-03-07", {})); self.assertTrue(facts.agrees("7 марта", "2026-03-07", {}))
        for wrong in ("7 May", "8 March", "March", "7 апреля"): self.assertFalse(facts.agrees(wrong, "2026-03-07", {}), wrong)
        self.assertTrue(facts.agrees("Saturday", "saturday", {})); self.assertTrue(facts.agrees("Суббота", "saturday", {})); self.assertFalse(facts.agrees("Sunday", "saturday", {}))
        self.assertTrue(facts.agrees("March", "2026-03", {})); self.assertFalse(facts.agrees("April", "2026-03", {}))

    def test_groups(self):
        q = lambda **k: facts.recount(dict(file="data/till-days-2026.csv", **k), self.dir, set())
        self.assertEqual(q(sum="cups", by="date", pick="which max"), "2026-03-07"); self.assertEqual(q(sum="cups", by="date", pick="max"), 388)
        self.assertIn(q(average="cups", by="weekday of date", pick="which max"), facts.WEEK); self.assertEqual(q(count="days", by="hour of first_receipt", pick="max"), 299)

    def test_european_dates_and_semicolons(self):
        (self.dir / "r.csv").write_text("nr;ein;preis\n1;14.03.2026;20,50\n2;15.03.2026;9,00\n3;15.03.2026;1.200,00\n", encoding="utf-8")
        q = lambda **k: facts.recount(dict(file="r.csv", **k), self.dir, set())
        self.assertEqual(q(count="x", by="ein", pick="which max"), "2026-03-15"); self.assertEqual(q(sum="preis"), 1229.5); self.assertEqual(q(count="x", where={"ein": "saturday"}), 1)
        self.assertEqual(facts.iso("3/4/2026"), "3/4/2026")

    def test_reads_must_mean_the_number(self):
        row = self.card(5)["rows"][1]; row["value"] = "8"; self.no("'8'", "Nine")
        row["value"] = "9"; row["proof"]["reads"] = "theirs"; self.no("card 6", "not a number word")

    def test_days_and_minutes_between(self):
        (self.dir / "r.csv").write_text("nr;in;out;from;to\n1;14.03.2026;20.03.2026;09:50;11:05\n2;01.02.2026;24.06.2026;10:00;10:05\n", encoding="utf-8")
        q = lambda **k: facts.recount(dict(file="r.csv", **k), self.dir, set())
        self.assertEqual(q(max="out - in"), 143); self.assertEqual(q(max="to - from"), 75); self.assertEqual(q(count="x", where={"out - in": ">5"}), 2)

    def test_words_the_owner_wants_out(self):
        self.pack["keep_out"] = ["Marta"]; self.card()["say"] = "Marta opened the till every morning."; self.no("keep_out")

    def test_number_on_the_front_only(self):
        self.card()["say"] = "The same order on 230 mornings, 12 of them in the rain."; self.no("says 12", "no row")

    def test_number_in_the_source_line(self):
        self.card(3)["source"] = "From the tally on the wall, 987 lines."; self.no("987")

    def test_invented_quote(self):
        self.card(3)["rows"][0]["proof"]["quote"] = "40 were us"; self.no("does not contain")

    def test_quote_that_does_not_say_it(self):
        self.card(3)["rows"][0]["proof"]["quote"] = "Tally on the wall"; self.no("'30'")

    def test_sum_with_a_stranger(self):
        self.card(5)["rows"][2]["proof"]["calc"] = "23 - 8 - 1"; self.no("uses 8")

    def test_no_code_in_a_sum(self):
        self.card(5)["rows"][2]["proof"]["calc"] = "__import__('os')"; self.no("may only use numbers")

    def test_no_proof(self):
        del self.card()["rows"][0]["proof"]; self.no("proof")

    def test_missing_file_and_column(self):
        self.card()["rows"][0]["proof"]["file"] = "data/none.csv"; self.no("file not found")
        self.pack = copy.deepcopy(GOOD); self.card()["rows"][2]["proof"]["most"] = "first"; self.no("no column", "first_receipt")

    def test_owner_must_say_yes(self):
        del self.card(1)["owner_said"]; self.no("card 2", "staff", "Show the owner")

    def test_money_in_three_languages(self):
        for text in ("Revenue went up.", "Выручка выросла.", "Der Umsatz stieg.", "It cost €5.", "It cost 5 USD."):
            self.pack = copy.deepcopy(GOOD); c = self.card(); c["say"] = text.replace("5", "7"); self.no("card 1", "money")

    def test_hard_subjects_and_children(self):
        for text in ("Everyone was sick in May.", "All the kids came.", "Все дети пришли.", "It was 5 cents."):
            self.pack = copy.deepcopy(GOOD); self.card()["say"] = text.replace("5", "7"); self.no("card 1", "Show the owner")

    def test_contacts(self):
        for text in ("Write to anna@example.com.", "Call +49 170 1234567.", "Call 0170 5550199.", "See www.example.com."):
            self.pack = copy.deepcopy(GOOD); self.card()["say"] = text; self.no("contacts")

    def test_customer_names(self):
        (self.dir / "data/orders.csv").write_text("id,Customer Name,what\n1,Marta Novak,bun\n", encoding="utf-8")
        self.pack["files"].append("data/orders.csv"); self.card()["say"] = "Marta Novak came every morning."; self.no("private column", "Customer Name")

    def test_too_long(self):
        self.card()["ask"] = "Who " + "really " * 9 + "came?"; self.no("characters", "60")
        self.pack = copy.deepcopy(GOOD); self.card()["ask"] = "Who loves Donaudampfschifffahrt?"; self.no("letters")

    def test_signs_that_do_not_print(self):
        for text in ("Coffee \u2615 first", "Coffee \U0001F600", "コーヒー"):
            self.pack = copy.deepcopy(GOOD); self.card()["say"] = text; self.no("card 1")

    def test_count_of_cards_and_rows(self):
        self.pack["cards"] = self.pack["cards"][:5]; self.no("6 to 10")
        self.pack = copy.deepcopy(GOOD); self.card()["rows"] = []; self.no("1 to 5")

    def test_typos_in_keys(self):
        self.card()["saying"] = "x"; self.no("unknown 'saying'")

    def test_unknown_object_theme_language(self):
        self.card()["picture"] = {"object": "rocket"}; self.no("rocket", "umbrella")
        self.pack = copy.deepcopy(GOOD); self.pack["theme"] = "plaid"; self.no("plaid")
        self.pack = copy.deepcopy(GOOD); self.pack["lang"] = "fr"; self.no("translate the buttons")

    def draw(self, svg):
        (self.dir / "p.svg").write_text(svg, encoding="utf-8"); self.card()["picture"] = {"drawing": "p.svg"}

    def test_a_drawing(self):
        self.draw('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g transform="translate(1 1) scale(.8)"><rect width="10" height="10" rx="2" fill="#888"/><circle cx="5" cy="5" r="2" fill="#fff"/><path d="M1 1h2v2H1z" style="fill:#111"/></g></svg>')
        build.check(self.pack, self.dir); cells = build.read_drawing(self.dir / "p.svg", "p.svg")
        import re; flat = re.sub(r"([ dmp])(\d+)", lambda m: m[1] * int(m[2]), cells); self.assertEqual(len(flat), 121 * 121)
        self.assertEqual(flat[60 * 121 + 60], "p"); self.assertEqual(flat[0], " "); self.assertGreater(flat.count("m"), flat.count("d") > 0)

    def test_paths_mean_what_svg_says(self):
        from drawing import path
        a = path("M0 0h10v10H0z", "x")[0]; self.assertEqual(a, [(0, 0), (10, 0), (10, 10), (0, 10), (0, 0)])
        half = path("M0 0a5 5 0 0110 0", "x")[0]; self.assertAlmostEqual(min(y for _, y in half), -5, 1); self.assertAlmostEqual(half[-1][0], 10)
        smooth = path("M0 0c0-5 10-5 10 0s10 5 10 0", "x")[0]; self.assertAlmostEqual(max(y for _, y in smooth), 3.75, 1)

    def test_drawings_that_cannot_be_printed(self):
        head = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">'
        for svg, said in ((head + '<path d="M0 0L10 10" stroke="#000" stroke-width=".1" fill="none"/></svg>', "too thin"), (head + "<text>hi</text></svg>", "<text>"), (head + '<rect width="9" height="9" fill="url(#g)"/></svg>', "colour"),
                          (head + "</svg>", "no shapes"), ("<svg><rect", "not a valid SVG"), ('<!DOCTYPE s [<!ENTITY a "b">]>' + head + "</svg>", "too complicated"), (head + '<path d="M0 0L1"/></svg>', "path command")):
            self.pack = copy.deepcopy(GOOD); self.draw(svg); self.no("card 1", said)

    def test_nothing_private_in_the_page(self):
        build.check(self.pack, self.dir)
        for c in self.pack["cards"]:
            if "chart" in c["picture"]: c["picture"] = build.chart(c["picture"], self.dir, 2026)
        page = build.page(self.pack)
        for secret in ("owner_said", "the cake was my idea", "till-days", "proof", "Staff did not want", "http://", "https://"):
            self.assertNotIn(secret, page)

    def test_text_cannot_become_code(self):
        self.pack["title"] = "</script><script>alert(1)"; build.check(self.pack, self.dir)
        for c in self.pack["cards"]:
            if "chart" in c["picture"]: c["picture"] = build.chart(c["picture"], self.dir, 2026)
        self.assertNotIn("<script>alert", build.page(self.pack))


class Numbers(unittest.TestCase):
    def test_same_number_written_differently(self):
        for text, value in (("1,234.5", 1234.5), ("1 234,5", 1234.5), ("1.234,5", 1234.5), ("1,234", 1234), ("12.5 km", 12.5), ("47 min", 47), ("1\u202f234", 1234)):
            self.assertEqual(facts.number(text)[0], value, text)

    def test_rounding_is_allowed_only_as_shown(self):
        self.assertTrue(facts.agrees("12.5", 12.46, {})); self.assertFalse(facts.agrees("12.5", 12.4, {})); self.assertFalse(facts.agrees("12", 13, {}))


if __name__ == "__main__":
    unittest.main()

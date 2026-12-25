"""The live example pages: python3 tools/site.py <folder>. The folder goes to the gh-pages branch.
It copies the two example packs and adds what a public page needs: a link preview and a way back here."""
import shutil
import sys
from base64 import b64encode
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKILL = ROOT / "skills/unwrap-my-year"
SITE = "https://kirilldodon2-ux.github.io/unwrap-my-year/"
REPO = "https://github.com/kirilldodon2-ux/unwrap-my-year"
PAGES = (
    ("coffee-shop", "index.html", "link-pigeon-hour.png", "Unwrap My Year: a café, 2026",
     "Seven sealed cards about the year of an invented café. Tear them open."),
    ("freelancer", "comma-desk.html", "link-comma-desk.png", "Unwrap My Year: a translator, 2026",
     "Eight sealed cards about the year of an invented translator. Tear them open."),
)
LINK = "color:inherit;text-underline-offset:5px"


def page(example, name, picture, title, text):
    html = (SKILL / "examples" / example / "pack.html").read_text(encoding="utf-8")
    url = SITE + ("" if name == "index.html" else name)
    icon = b64encode((SKILL / "assets/icon.svg").read_bytes()).decode()
    head = "\n".join(
        [f'<meta name="description" content="{escape(text)}">', f'<link rel="canonical" href="{url}">',
         f'<link rel="icon" href="data:image/svg+xml;base64,{icon}">', '<meta name="twitter:card" content="summary_large_image">']
        + [f'<meta property="og:{key}" content="{escape(value)}">' for key, value in (
            ("type", "website"), ("site_name", "Unwrap My Year"), ("title", title), ("description", text), ("url", url),
            ("image", SITE + picture), ("image:width", "1280"), ("image:height", "640"))])
    before, after = '</h1><span>', '</title>'
    assert html.count(before) == 1 and html.count(after) == 1
    return html.replace(after, after + "\n" + head).replace(before, f'</h1><a href="{REPO}" style="{LINK}">Get yours</a><span>')


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for one in PAGES:
        (out / one[1]).write_text(page(*one), encoding="utf-8")
        shutil.copy(ROOT / "media" / one[2], out)
    (out / ".nojekyll").touch()
    print(*sorted(p.name for p in out.iterdir() if p.name != ".git"))


if __name__ == "__main__":
    main()

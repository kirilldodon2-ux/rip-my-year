#!/usr/bin/env python3
"""Saves every card of a finished pack, front and back, as 1080 x 1920 pictures, with the Chrome, Chromium or Edge already on this computer.

    python3 stills.py pack.html [folder]
"""
import argparse, base64, html, json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

PLACES = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
          *(rf"{os.environ.get(v, '')}\{p}" for v in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA") for p in (r"Google\Chrome\Application\chrome.exe", r"Microsoft\Edge\Application\msedge.exe"))]


def browser():
    for name in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "chrome", "msedge"):
        if shutil.which(name):
            return shutil.which(name)
    return next((p for p in PLACES if Path(p).is_file()), None)


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("page", type=Path)
    a.add_argument("folder", type=Path, nargs="?")
    a = a.parse_args()
    if not a.page.is_file():
        sys.exit(f"No such file: {a.page}")
    program, folder = browser(), a.folder or a.page.with_name("stills")
    if not program:
        sys.exit("No Chrome, Chromium or Edge found. Open the page and press Save under each card instead.")
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) if sys.version_info >= (3, 10) else tempfile.TemporaryDirectory() as profile:
        try:
            page = subprocess.run([program, "--headless=new", "--disable-gpu", "--no-first-run", f"--user-data-dir={profile}", "--dump-dom", a.page.resolve().as_uri() + "#stills"], capture_output=True, timeout=120).stdout.decode("utf-8", "replace")
        except subprocess.TimeoutExpired:
            sys.exit("The browser did not answer in two minutes. Open the page and press Save under each card instead.")
    found = re.search(r"<pre>(\[.*?\])</pre>", page, re.S)
    if not found:
        sys.exit("The browser gave no pictures. Is this a page made by build.py?")
    folder.mkdir(parents=True, exist_ok=True)
    pictures = json.loads(html.unescape(found[1]))
    cards = len(pictures) // 2
    for i, picture in enumerate(pictures):
        name = folder / ("0-sealed.png" if i == 0 else f"{i}.png" if i <= cards else f"{i - cards}-back.png")
        name.write_bytes(base64.b64decode(picture.split(",", 1)[1]))
        print(name)


if __name__ == "__main__":
    main()

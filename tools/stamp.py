"""Stamp ?v=<hash> onto the site's CSS and JS links in every page.

vercel.json lets browsers cache assets/*.css and *.js for a year, so a changed file must get a new URL.
Run before every deploy:  python tools/stamp.py
"""
import hashlib, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ["assets/site.css", "assets/site.js", "assets/finder.js", "assets/ascent.js"]
ver = {a: hashlib.sha1((ROOT / a).read_bytes()).hexdigest()[:8] for a in ASSETS if (ROOT / a).exists()}
changed = 0
for page in ROOT.rglob("*.html"):
    if any(part.startswith(".") for part in page.parts): continue
    s = page.read_text(encoding="utf-8")
    t = s
    for a, v in ver.items():
        t = re.sub(r'(["\'])/' + re.escape(a) + r'(\?v=[0-9a-f]+)?\1', lambda m: f'{m.group(1)}/{a}?v={v}{m.group(1)}', t)
    if t != s:
        page.write_text(t, encoding="utf-8", newline="\n"); changed += 1
print("versions:", ver, "| pages updated:", changed)

#!/usr/bin/env python3
"""Päivittää Google-arvostelujen määrän ja keskiarvon nettisivulle.
Käyttö: python3 scripts/update-reviews.py <arvosteluja> <keskiarvo>   esim. 231 4.7
Tulostaa CHANGED jos tiedostoja muuttui, muuten UNCHANGED."""
import re, sys, pathlib
n = int(sys.argv[1]); r = f"{float(sys.argv[2]):.1f}".replace(".", ",")
root = pathlib.Path(__file__).resolve().parent.parent
changed = False
for f in ["index.html", "tilaa.html"]:
    p = root / f; s = p.read_text(encoding="utf-8"); o = s
    s = re.sub(r"Google · \d+ arvostelua", f"Google · {n} arvostelua", s)
    s = re.sub(r"(<b>)\d,\d(</b>\s*(?:<div><span class=\"stars\">★★★★★</span><small>)?Google ·)", rf"\g<1>{r}\2", s)
    s = re.sub(r"(<b>)\d,\d(</b> Go)", rf"\g<1>{r}\2", s)
    s = re.sub(r"(class=\"h-scorecard\"><b>)\d,\d(</b>)", rf"\g<1>{r}\2", s)
    if s != o: p.write_text(s, encoding="utf-8"); changed = True
print("CHANGED" if changed else "UNCHANGED")

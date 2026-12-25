#!/usr/bin/env python3
"""Build ops/index.html from ui.html + engine.js + coast.json. Coast: Natural Earth 1:50m, public domain."""
import pathlib
R = pathlib.Path(__file__).resolve().parent
html = (R / 'ui.html').read_text()
for k, f in {'__ENGINE__': 'engine.js', '__COAST__': 'coast.json'}.items():
    assert html.count(k) == 1, k
    html = html.replace(k, (R / f).read_text())
(R / 'index.html').write_text(html)

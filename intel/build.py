#!/usr/bin/env python3
"""Build intel/index.html. Font and pixel art come from the main game; coast is Natural Earth 1:50m (public domain)."""
import json, pathlib, re
R = pathlib.Path(__file__).resolve().parent
game = (R.parent / 'index.html').read_text()
font = re.search(r'@font-face\{font-family:"Watchkeeper".*?\}', game, re.S).group(0)
pal = dict(re.findall(r"(\w):'(#[0-9a-f]{6})'", game[game.index('const PAL = {'):game.index('const SPR = {')]))
art = game[game.index('const SPR = {'):game.index('const SPRC')]
spr = {k: re.search(r'\b' + k + r':`([^`]+)`', art).group(1) for k in ('cutter', 'trawler', 'gofast', 'semisub', 'cargo', 'drone')}
icons = game[game.index('const PXI = {'):]
pxi = {k: re.search(r'\b' + k + r':\s*`([^`]+)`', icons).group(1) for k in ('sat', 'phone', 'doc', 'storm', 'buoy', 'person', 'graph', 'coin', 'lock')}
html = (R / 'ui.html').read_text()
for k, v in {'__FONT__': font, '__PAL__': json.dumps(pal), '__SPR__': json.dumps(spr), '__PXI__': json.dumps(pxi), '__ENGINE__': (R / 'engine.js').read_text(), '__COAST__': (R / 'coast.json').read_text()}.items():
    assert html.count(k) == 1, k
    html = html.replace(k, v)
(R / 'index.html').write_text(html)

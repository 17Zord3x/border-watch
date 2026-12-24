#!/usr/bin/env python3
"""Build lab/index.html from ui.html + engine.js (font and coast come from the main game)."""
import re, pathlib
R = pathlib.Path(__file__).resolve().parent; game = (R.parent / 'index.html').read_text()
font = re.search(r'@font-face\{font-family:"Watchkeeper".*?\}', game, re.S).group(0)
narco = game[game.index("addPack({id:'narco'"):]
land = [re.search(k + r":(\[\[.*?\]\])", narco, re.S).group(1) for k in ('mainland', 'gorgona', 'coiba', 'malpelo')]
land.append('[[-79.05,8.5],[-78.85,8.48],[-78.78,8.25],[-78.95,8.22]]')  # Isla del Rey, rough shape
html = (R / 'ui.html').read_text()
for k, v in {'__FONT__': font, '__LAND__': ','.join(land), '__ENGINE__': (R / 'engine.js').read_text()}.items(): html = html.replace(k, v)
(R / 'index.html').write_text(html)

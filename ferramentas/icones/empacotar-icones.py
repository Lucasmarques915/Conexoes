#!/usr/bin/env python3
"""Empacota novas-src/icones/ICO-xxx.png em folhas assets/icones/icones-NN-<hash>.webp
(8×8 células de 256 px) e escreve js/gameicons-data.js. (Recriado em 15/12.)"""
import os, glob, json, hashlib
from PIL import Image
SRC = '/home/claude/novas-src/icones'; OUT = 'assets/icones'; COLS, CELL, PER = 8, 256, 64
os.makedirs(OUT, exist_ok=True)
for f in glob.glob(f'{OUT}/*.webp'): os.remove(f)
cat = json.load(open('ferramentas/icones/catalogo.json'))
codes = [c['c'] for c in cat if os.path.exists(f"{SRC}/{c['c']}.png")]
img = {}
for s in range(0, len(codes), PER):
    chunk = codes[s:s + PER]; rows = (len(chunk) + COLS - 1) // COLS
    sheet = Image.new('RGBA', (COLS * CELL, rows * CELL), (0, 0, 0, 0))
    for k, code in enumerate(chunk):
        sheet.paste(Image.open(f'{SRC}/{code}.png').convert('RGBA').resize((CELL, CELL), Image.LANCZOS), ((k % COLS) * CELL, (k // COLS) * CELL))
    tmp = '/tmp/ico-sheet.webp'; sheet.save(tmp, quality=86, method=6)
    h = hashlib.md5(open(tmp, 'rb').read()).hexdigest()[:8]
    name = f'icones-{s // PER + 1:02d}-{h}.webp'; os.replace(tmp, f'{OUT}/{name}')
    for k, code in enumerate(chunk): img[code] = [name, k, rows]
with open('js/visual/gameicons-data.js', 'w') as f:
    f.write('/* Gerado por ferramentas/icones/empacotar-icones.py — não editar à mão. */\n')
    f.write('window.GAME_ICON_CAT = ' + json.dumps(cat, ensure_ascii=False) + ';\n')
    f.write('window.GAME_ICON_IMG = ' + json.dumps(img) + ';\n')
print(len(img), 'de', len(cat), 'ícones instalados')

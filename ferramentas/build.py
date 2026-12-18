#!/usr/bin/env python3
"""Junta os scripts listados em ferramentas/ordem-scripts.json em js/bundle.js,
atualiza o <script> do index.html e o service worker (sw.js): entrada do bundle e
versão do cache. Rodar SEMPRE depois de editar qualquer js/*.js.
(Recriado em 15/12 a partir do bundle publicado.)"""
import json, re, hashlib, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
order = json.load(open('ferramentas/ordem-scripts.json'))
out = ''.join(f'/* ===== {f} ===== */\n' + open(f, encoding='utf-8').read().rstrip('\n') + '\n\n;\n' for f in order)
open('js/bundle.js', 'w', encoding='utf-8').write(out)
h = hashlib.md5(out.encode('utf-8')).hexdigest()[:8]
idx = open('index.html', encoding='utf-8').read()
idx = re.sub(r'<script src="js/bundle\.js\?v=[0-9a-f]+"></script>', f'<script src="js/bundle.js?v={h}"></script>', idx)
open('index.html', 'w', encoding='utf-8').write(idx)
sw = open('sw.js', encoding='utf-8').read()
sw = re.sub(r"'\./js/bundle\.js\?v=[0-9a-f]+'", f"'./js/bundle.js?v={h}'", sw)
m = re.search(r'const CACHE = "desenvolvendo-habilidades-v(\d+)";', sw)
n = int(m.group(1)) + 1
sw = sw.replace(m.group(0), f'const CACHE = "desenvolvendo-habilidades-v{n}";')
open('sw.js', 'w', encoding='utf-8').write(sw)
print(f'bundle.js {len(out) // 1024} KB · v={h} · desenvolvendo-habilidades-v{n}')

#!/usr/bin/env python3
"""Modelagem em vídeo: prepara os trechos enviados e monta um vídeo por lição.
Uso:
  preparar-videos.py VM01-1=arquivo.mp4 VM01-2=... [VM01-1t=... para a versão adolescente]
  preparar-videos.py VM01=arquivo.mp4@4.3,7.2       (um vídeo só; @ = onde cada passo começa)
  preparar-videos.py VM04=arquivo.mp4@1.0:4.2,6.6   (1.0: = pula o começo até 1 s)
  preparar-videos.py                                (só remonta com o que já está em novas-src/videos)
Cada trecho vira 720 px de altura (proporção original), 24 fps, H.264 + som AAC (o som do próprio vídeo; sem som, entra silêncio).
Uma lição só entra no jogo quando TODOS os trechos dela existem (nada é inventado).
Saída: assets/videos/vmXX-k|t-<hash>.mp4, assets/videos/quadros-<hash>.webp e js/videos-data.js.
(Recriado em 15/12.)"""
import sys, os, json, glob, subprocess, hashlib
from PIL import Image
SRC = '/home/claude/novas-src/videos'; OUT = 'assets/videos'; CELL, COLS = 256, 8
cat = json.load(open('ferramentas/videos/catalogo.json'))
os.makedirs(SRC, exist_ok=True); os.makedirs(OUT, exist_ok=True)
def run(*a): subprocess.run(a, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def dur(p): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode().strip())
VF = 'scale=-2:720,fps=24,format=yuv420p'
def has_audio(p): return bool(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', p]).strip())
def prep(path, code, ss=None, to=None):
    cut = (['-ss', f'{ss}'] if ss is not None else []) + (['-t', f'{to - (ss or 0):.3f}'] if to is not None else [])
    a = ['ffmpeg', '-y', '-i', path] + ([] if has_audio(path) else ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']) + cut
    run(*a, '-map', '0:v:0', '-map', '0:a:0' if has_audio(path) else '1:a:0', '-shortest', '-vf', VF, '-af', 'aresample=48000',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-g', '24', '-c:a', 'aac', '-b:a', '128k', '-ac', '2', f'{SRC}/{code}.mp4')
    print(code, 'preparado', round(dur(f'{SRC}/{code}.mp4'), 1), 's')
for arg in sys.argv[1:]:
    code, path = arg.split('=', 1)
    if '@' in path:
        path, cuts = path.rsplit('@', 1)
        teen = code.endswith('t'); lid = code[:-1] if teen else code
        st = 0.0
        if ':' in cuts: st, cuts = cuts.split(':', 1); st = float(st)
        pts = [st] + [float(x) for x in cuts.split(',')] + [dur(path)]
        for i in range(len(pts) - 1): prep(path, f'{lid}-{i + 1}{"t" if teen else ""}', pts[i], pts[i + 1])
    else: prep(path, code)
for f in glob.glob(f'{OUT}/*'): os.remove(f)
lib, frames, tiles = {}, {}, []
for lid, n in cat.items():
    for band, suf in (('k', ''), ('t', 't')):
        clips = [f'{SRC}/{lid}-{i}{suf}.mp4' for i in range(1, n + 1)]
        if not all(os.path.exists(c) for c in clips): continue
        segs, t = [], 0.0
        for i, c in enumerate(clips):
            d = dur(c); segs.append([round(t, 2), round(t + d, 2)]); t += d
            fr = '/tmp/vm-frame.png'
            run('ffmpeg', '-y', '-ss', f'{d * 0.55:.2f}', '-i', c, '-frames:v', '1', '-vf', f'scale={CELL}:{CELL}:force_original_aspect_ratio=increase,crop={CELL}:{CELL}', fr)
            frames[f'{lid}-{band}-{i + 1}'] = len(tiles); tiles.append(Image.open(fr).convert('RGB'))
        lst = '/tmp/vm-concat.txt'; open(lst, 'w').write(''.join(f"file '{c}'\n" for c in clips))
        tmp = f'/tmp/{lid}-{band}.mp4'
        run('ffmpeg', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30', '-pix_fmt', 'yuv420p', '-g', '24',
            '-c:a', 'aac', '-b:a', '96k', '-ac', '2', '-movflags', '+faststart', tmp)
        h = hashlib.md5(open(tmp, 'rb').read()).hexdigest()[:8]
        name = f'{lid.lower()}-{band}-{h}.mp4'; os.replace(tmp, f'{OUT}/{name}')
        wh = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f'{OUT}/{name}']).decode().strip().split(',')
        lib.setdefault(lid, {})[band] = {'f': f'{OUT}/{name}', 'seg': segs, 'w': int(wh[0]), 'h': int(wh[1])}
        print(lid, band, len(clips), 'trechos', round(t, 1), 's', round(os.path.getsize(f'{OUT}/{name}') / 1024), 'KB')
atlas = None
if tiles:
    rows = (len(tiles) + COLS - 1) // COLS
    sheet = Image.new('RGB', (COLS * CELL, rows * CELL), (255, 255, 255))
    for i, im in enumerate(tiles): sheet.paste(im, ((i % COLS) * CELL, (i // COLS) * CELL))
    sheet.save('/tmp/quadros.webp', quality=80)
    h = hashlib.md5(open('/tmp/quadros.webp', 'rb').read()).hexdigest()[:8]
    atlas = f'{OUT}/quadros-{h}.webp'; os.replace('/tmp/quadros.webp', atlas)
    atlas = {'f': atlas, 'cols': COLS, 'rows': rows}
with open('js/conteudo/videos-data.js', 'w') as f:
    f.write('/* Gerado por ferramentas/videos/preparar-videos.py — não editar à mão. */\n')
    f.write('window.VIDEO_LIB = ' + json.dumps(lib, ensure_ascii=False) + ';\n')
    f.write('window.VIDEO_FRAMES = ' + json.dumps({'atlas': atlas, 'idx': frames}) + ';\n')
print(f'{len(lib)} de {len(cat)} lições com vídeo')

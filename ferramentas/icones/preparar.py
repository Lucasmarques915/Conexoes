#!/usr/bin/env python3
"""Prepara imagens dos minijogos: CODIGO=arquivo ...
Tira o fundo liso (preto ou branco) por preenchimento a partir das bordas,
recorta, centraliza num quadrado e salva 512×512 em novas-src/icones/CODIGO.png.
(Recriado em 15/12.)"""
import sys
import numpy as np, cv2
from PIL import Image, ImageFilter
OUT = '/home/claude/novas-src/icones'
for arg in sys.argv[1:]:
    code, path = arg.split('=', 1)
    im = Image.open(path).convert('RGB'); a = np.array(im)
    h, w = a.shape[:2]
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    bg = np.median(border, axis=0)
    dark = bg.mean() < 128
    tol = 26 if dark else 14
    mask = np.zeros((h + 2, w + 2), np.uint8)
    flood = a.copy()
    flags = 4 | cv2.FLOODFILL_MASK_ONLY | cv2.FLOODFILL_FIXED_RANGE | (255 << 8)
    for x, y in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2)]:
        if np.abs(a[y, x].astype(int) - bg).max() <= tol * 2 and mask[y + 1, x + 1] == 0:
            cv2.floodFill(flood, mask, (x, y), 0, (tol,) * 3, (tol,) * 3, flags)
    alpha = 255 - mask[1:-1, 1:-1]
    al = Image.fromarray(alpha).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    rgba = im.convert('RGBA'); rgba.putalpha(al)
    bb = al.point(lambda v: 255 if v > 24 else 0).getbbox()
    rgba = rgba.crop(bb)
    side = int(max(rgba.size) * 1.08)
    c = Image.new('RGBA', (side, side), (0, 0, 0, 0)); c.paste(rgba, ((side - rgba.width) // 2, (side - rgba.height) // 2), rgba)
    c.resize((512, 512), Image.LANCZOS).save(f'{OUT}/{code}.png')
    print(code, 'ok', 'fundo escuro' if dark else 'fundo claro')

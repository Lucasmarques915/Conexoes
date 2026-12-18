#!/usr/bin/env python3
"""Recortes feitos à mão onde o recorte automático falha (recriado em 15/12):
 ICO-043  dente branco em fundo branco → GrabCut
 ICO-101  bola + escudo em fundo cinza com sombra → círculo medido + máscara do escudo"""
import cv2, numpy as np
from PIL import Image, ImageFilter
OUT = '/home/claude/novas-src/icones'
def save(rgba, alpha, code, blur=0.9):
    al = Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(blur)); rgba.putalpha(al)
    rgba = rgba.crop(al.point(lambda v: 255 if v > 20 else 0).getbbox())
    side = int(max(rgba.size) * 1.08); c = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    c.paste(rgba, ((side - rgba.width) // 2, (side - rgba.height) // 2), rgba)
    c.resize((512, 512), Image.LANCZOS).save(f'{OUT}/{code}.png'); print(code, 'ok')
# ICO-043
img = cv2.imread('/mnt/user-data/uploads/be53e6b0-272705.jpg'); h, w = img.shape[:2]; s = 1024 / max(h, w)
img = cv2.resize(img, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA); h, w = img.shape[:2]
bg = np.median(np.array([img[2, 2], img[2, w - 3], img[h - 3, 2], img[h - 3, w - 3]]), axis=0)
ys, xs = np.where(np.abs(img.astype(int) - bg).max(axis=2) > 18); m = 20
x0, y0 = max(xs.min() - m, 1), max(ys.min() - m, 1)
rect = (x0, y0, min(xs.max() + m, w - 2) - x0, min(ys.max() + m, h - 2) - y0)
mask = np.zeros((h, w), np.uint8); cv2.grabCut(img, mask, rect, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_RECT)
fg = np.where((mask == 1) | (mask == 3), 255, 0).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(fg); keep = np.zeros_like(fg)
for i in range(1, n):
    if st[i, 4] > 0.01 * fg.sum() / 255: keep[lab == i] = 255
keep = np.array(Image.fromarray(keep).filter(ImageFilter.MinFilter(3)))
save(Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB)).convert('RGBA'), keep, 'ICO-043')
# ICO-101
img = cv2.imread('/mnt/user-data/uploads/265bbb7f-272706.jpg'); H, W = img.shape[:2]
hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV); yy, xx = np.mgrid[0:H, 0:W]
ball = ((xx - 557.5) ** 2 + (yy - 680.5) ** 2) <= 395 ** 2
sh = cv2.morphologyEx(((hsv[..., 1] > 60) & (xx > 1000)).astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
cnts, _ = cv2.findContours(sh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
shm = np.zeros((H, W), np.uint8); cv2.drawContours(shm, [max(cnts, key=cv2.contourArea)], -1, 255, -1)
save(Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB)).convert('RGBA'), ((ball | (shm > 0)) * 255).astype(np.uint8), 'ICO-101', 1.2)

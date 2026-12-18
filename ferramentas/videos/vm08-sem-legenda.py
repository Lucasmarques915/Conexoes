#!/usr/bin/env python3
"""VM08: tira a legenda "Obrigado, mamãe!" (≈4,5–6,0 s) do vídeo enviado, trocando a área
pelos quadros limpos de antes e de depois dela (mistura gradual). (Recriado em 15/12.)"""
import cv2, numpy as np, subprocess
src = '/mnt/user-data/uploads/7972f63c-272937.mp4'; out = '/home/claude/novas-src/videos-orig/VM08-sem-legenda.mp4'
cap = cv2.VideoCapture(src); fps = cap.get(5); W = int(cap.get(3)); H = int(cap.get(4)); frames = []
while True:
    ok, f = cap.read()
    if not ok: break
    frames.append(f)
x0, x1, y0, y1 = 490, 790, 618, 686
a = frames[int(4.4 * fps)][y0:y1, x0:x1].astype(float); b = frames[int(6.3 * fps)][y0:y1, x0:x1].astype(float)
mask = np.zeros((y1 - y0, x1 - x0), np.float32); mask[6:-6, 8:-8] = 1; mask = cv2.GaussianBlur(mask, (0, 0), 4)[..., None]
i0, i1 = int(4.4 * fps), int(6.3 * fps)
vw = cv2.VideoWriter('/tmp/vm08raw.mp4', cv2.VideoWriter_fourcc(*'mp4v'), fps, (W, H))
for i, f in enumerate(frames):
    if i0 < i < i1:
        w = (i - i0) / (i1 - i0); clean = a * (1 - w) + b * w
        r = f[y0:y1, x0:x1].astype(float); f[y0:y1, x0:x1] = np.clip(r * (1 - mask) + clean * mask, 0, 255).astype(np.uint8)
    vw.write(f)
vw.release()
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', '/tmp/vm08raw.mp4', '-i', src, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-shortest', out], check=True)   # o som original volta
print('ok', out)

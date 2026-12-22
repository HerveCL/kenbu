"""Modèle allégé (allege.mjs) -> src/assets/decor/<nom>.json : sommets entiers dans la boîte (base au sol, 1 de haut), normales 8 bits, UV 16 bits, triangles.
usage : emballe.py <dossier de travail> <nom du modèle allégé> <nom dans le jeu> [largeur de la peinture]"""
import sys, json, base64, os, numpy as np
from PIL import Image
d, src, nom = sys.argv[1:4]; tw = int(sys.argv[4]) if len(sys.argv) > 4 else 0; out = 'src/assets/decor/'
p = np.fromfile(f'{d}/{src}.pos', np.float32).reshape(-1, 3); u = np.fromfile(f'{d}/{src}.uv', np.float32).reshape(-1, 2); n = np.fromfile(f'{d}/{src}.nor', np.float32).reshape(-1, 3); i = np.fromfile(f'{d}/{src}.idx', np.uint32)
a, b = p.min(0), p.max(0); s = b - a; q = np.round((p - (a + b) / 2) / (s / 2) * 32767).astype('<i2'); size = (s / s[1]).round(4).tolist()
assert u.min() > -0.01 and u.max() < 1.01, (u.min(), u.max())
big = len(p) > 65535; E = lambda x: base64.b64encode(x.tobytes()).decode()
json.dump({'v': 2, 'size': size, 'big': bool(big), 'pos': E(q), 'uv': E(np.round(np.clip(u, 0, 1) * 65535).astype('<u2')), 'nor': E(np.round(np.clip(n, -1, 1) * 127).astype('i1')), 'idx': E(i.astype('<u4' if big else '<u2'))}, open(out + nom + '.json', 'w'))
if tw:
    m = src.split('-')[0]
    for x in ('', '-n'):
        f = f'{d}/{m}{x}.jpg'
        if os.path.exists(f): Image.open(f).resize((tw, tw), Image.LANCZOS).save(f'{out}{nom}{"-relief" if x else ""}.webp', quality=84)

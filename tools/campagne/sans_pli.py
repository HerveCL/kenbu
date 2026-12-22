"""Efface la bande brune du pli central du papier (Hervé, 21/12/2026 : pas de marque de pliage).
Usage : python3 tools/campagne/sans_pli.py entrée.webp sortie.webp
Seule la teinte lente est corrigée (grain et taches fines gardés) : entre 40 % et 62 % de la largeur, elle est remplacée par un passage régulier d'un bord à l'autre."""
import sys
import numpy as np
from PIL import Image, ImageFilter

im = Image.open(sys.argv[1]).convert('RGB')
w, h = im.size
petit = im.resize((w // 8, h // 8), Image.BOX).filter(ImageFilter.GaussianBlur(5))
lent = np.asarray(petit, np.float32)
a, b = int(lent.shape[1] * .40), int(lent.shape[1] * .62)
t = np.linspace(0, 1, b - a, dtype=np.float32)[None, :, None]
cible = lent.copy()
cible[:, a:b] = lent[:, a:a + 1] * (1 - t) + lent[:, b - 1:b] * t
gain = cible / np.maximum(lent, 1)
px = np.asarray(im, np.float32)
for c in range(3):
    g = np.asarray(Image.fromarray(gain[:, :, c]).resize((w, h), Image.BICUBIC))
    px[:, :, c] *= g
Image.fromarray(np.clip(px, 0, 255).astype(np.uint8)).save(sys.argv[2], quality=80, method=6)

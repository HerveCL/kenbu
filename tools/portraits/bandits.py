"""Portraits des bandits de la route (Hervé, 27/12/2026) : trois nobushi, trois rōnin, trois chasseurs de fuyards ; le n° 1 de chaque bande est son chef.

  python3 tools/portraits/bandits.py <dossier kenbu du projet> [dossier de sortie]

Dessins (Gemini) : sources/personnages/bandits/<bande>-<n>.png. Mêmes cadrages que personnages.py, en deux planches (512 fichiers au plus en ligne) :
  portraits-reunis/bandits-bande.webp   tout le dessin, cinq par rangée ;
  portraits-petits/bandits.webp         plus serré sur le visage, huit par rangée, bords prolongés.
Ordre des cases : celui de BANDES dans src/engine/embuscades.ts.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC = Path(sys.argv[1]) / 'sources/personnages/bandits'
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).parents[2] / 'src/assets'
N, GRAND, PETIT, MARGE, COLS, SERRE = 800, 640, 192, 4, 8, .84
BANDES = ('nobushi', 'ronin', 'chasseur')


def dessin(f):
    """Le buste seul, sur fond blanc, posé au bas d'un carré."""
    a = np.asarray(Image.open(f).convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(np.float32)
    fond = np.median(np.concatenate([a[:12].reshape(-1, 3), a[:, :12].reshape(-1, 3)]), 0)
    a = np.clip(a / np.minimum(fond, 254) * 255, 0, 255); m = a.min(2) < 226
    lab, n = nd.label(nd.binary_dilation(m, iterations=3)); m = lab == 1 + int(np.argmax(nd.sum(m, lab, range(1, n + 1))))
    a[~m] = 255; y, x = np.where(m); im = Image.fromarray(a[y.min():y.max() + 1, x.min():x.max() + 1].astype(np.uint8))
    s = int(max(im.size) * 1.03); o = Image.new('RGB', (s, s), 'white'); o.paste(im, ((s - im.width) // 2, s - im.height))
    return o.resize((N, N), Image.LANCZOS)


def serre(im):
    """Plus près du visage, centré sur l'axe de la tête."""
    m = np.asarray(im).min(2) < 232; ys = np.where(m)[0]; y0, h = ys.min(), ys.max() - ys.min()
    t = np.where(m[y0 + int(h * .2):y0 + int(h * .45)])[1]; tete = (np.percentile(t, 2) + np.percentile(t, 98)) / 2
    c = int(h * SERRE); o = Image.new('RGB', (c, c), 'white'); o.paste(im, (-int(tete - c / 2), -int(y0 - c * .05)))
    return np.pad(np.asarray(o.resize((PETIT, PETIT), Image.LANCZOS)), ((MARGE, MARGE), (MARGE, MARGE), (0, 0)), mode='edge')


L = [dessin(SRC / f'{b}-{i}.png') for b in BANDES for i in (1, 2, 3)]
g = Image.new('RGB', (5 * GRAND, 2 * GRAND), 'white'); c = PETIT + 2 * MARGE; p = Image.new('RGB', (COLS * c, 2 * c), 'white')
for i, im in enumerate(L):
    g.paste(im.resize((GRAND, GRAND), Image.LANCZOS), (i % 5 * GRAND, i // 5 * GRAND)); p.paste(Image.fromarray(serre(im)), (i % COLS * c, i // COLS * c))
g.save(OUT / 'portraits-reunis/bandits-bande.webp', quality=84, method=6); p.save(OUT / 'portraits-petits/bandits.webp', quality=88, method=6)

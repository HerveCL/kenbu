"""Découpe les portraits des pions dans les dessins d'Hervé (Gemini) : casque entier ET buste, sans bord coupé net.

  python3 tools/portraits/decouper.py <dossier kenbu du projet> [dossier de sortie]

Deux cadrages par portrait (Hervé, 22/12/2026 : les casques prenaient toute l'image et le buste était coupé) :
  <clan>-<rang>-<n>.webp        grand : tout le dessin, du sommet du casque au bas du plastron (fenêtres, fiches) ;
  ../portraits-petits/<même nom> petit : casque entier, visage plus grand et haut du plastron (bandeaux, listes du téléphone).
Le fond reste blanc : le jeu fond le dessin dans le papier (mix-blend-mode: multiply).
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = Path(sys.argv[1])
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).parents[2] / 'src/assets/portraits'
GRAND, PETIT = 512, 192
# fichier, colonnes, lignes, noms dans l'ordre de lecture (None : dessin remplacé par une version retouchée)
PLANCHES = [
    ('portraits/Planche A – 6 soldats Hishi.png', 3, 2, [f'hishi-soldat-{i}' for i in range(1, 7)]),
    ('portraits/Planche B – 6 soldats Mitsuboshi.png', 3, 2, [f'mitsuboshi-soldat-{i}' for i in range(1, 7)]),
    ('portraits/Planche C – 3 cavaliers et 1 roi Hishi.png', 2, 2, ['hishi-cavalier-1', 'hishi-cavalier-2', 'hishi-cavalier-3', None]),
    ('portraits/Planche D – 3 cavaliers et 1 roi Mitsuboshi.png', 2, 2, ['mitsuboshi-cavalier-1', 'mitsuboshi-cavalier-2', 'mitsuboshi-cavalier-3', None]),
    ('portraits/hishi-roi-2.png', 1, 1, ['hishi-roi-2']),
    ('portraits/mitsoboshi-roi-2.png', 1, 1, ['mitsuboshi-roi-2']),
]
# daimyō n° 1 : dessinés en pied ; bas du buste (part de la hauteur), fondu comme un lavis pour finir comme les autres
EN_PIED = [('Images/samourai-roi-hishi.jpeg', 'hishi-roi-1', .345), ('Images/samourai-roi-mitsuboshi.png', 'mitsuboshi-roi-1', .345)]
# petit cadrage : côté du carré, en part de la hauteur du dessin (les casques des soldats sont larges : presque tout le dessin)
SERRE = {'soldat': .94, 'cavalier': .80, 'roi': .84}


def lire(f):
    im = Image.open(SRC / f).convert('RGBA')
    return np.asarray(Image.alpha_composite(Image.new('RGBA', im.size, 'white'), im).convert('RGB'))


def trait(a):
    """Ce qui est dessiné (le fond des planches n'est pas tout à fait blanc)."""
    return a.min(axis=2) < 232


def carre(a, cx, haut, cote):
    """Carré de côté `cote` centré sur cx, complété de blanc s'il sort de l'image."""
    cote = int(round(cote)); x0 = int(round(cx - cote / 2)); y0 = int(round(haut))
    out = np.full((cote, cote, 3), 255, np.uint8); H, W = a.shape[:2]
    sx, sy, ex, ey = max(0, x0), max(0, y0), min(W, x0 + cote), min(H, y0 + cote)
    out[sy - y0:ey - y0, sx - x0:ex - x0] = a[sy:ey, sx:ex]
    return Image.fromarray(out)


def ecrire(a, nom):
    m = trait(a); lab, n = ndimage.label(ndimage.binary_dilation(m, iterations=2))
    tailles = ndimage.sum(m, lab, range(1, n + 1)); m &= np.isin(lab, [i + 1 for i, t in enumerate(tailles) if t > tailles.max() * .004])
    ys, xs = np.where(m); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max(); h, w = y1 - y0, x1 - x0
    rang = nom.split('-')[1]
    # axe de la tête : milieu du dessin dans le tiers sous le sommet du casque
    t = np.where(m[y0 + int(h * .25):y0 + int(h * .5)])[1]; tete = (np.percentile(t, 2) + np.percentile(t, 98)) / 2
    cote = max(h, w) * 1.03
    grand = carre(a, (x0 + x1) / 2, y1 + h * .01 - cote, cote)
    c2 = h * SERRE[rang]; petit = carre(a, tete, y0 - c2 * .05, c2)
    PETITS = OUT.parent / 'portraits-petits'; PETITS.mkdir(parents=True, exist_ok=True); OUT.mkdir(exist_ok=True)
    grand.resize((GRAND, GRAND), Image.LANCZOS).save(OUT / f'{nom}.webp', quality=86, method=6)
    petit.resize((PETIT, PETIT), Image.LANCZOS).save(PETITS / f'{nom}.webp', quality=88, method=6)
    print(nom, 'dessin', w, 'x', h)


for f, cols, rows, noms in PLANCHES:
    a = lire(f); H, W = a.shape[:2]; m = trait(a)
    lab, n = ndimage.label(ndimage.binary_dilation(m, iterations=3)); centres = ndimage.center_of_mass(m, lab, range(1, n + 1))
    tailles = ndimage.sum(m, lab, range(1, n + 1))
    gros = [i for i, t in enumerate(tailles) if t > 4000]
    assert len(gros) == cols * rows, (f, len(gros))
    for i, nom in enumerate(noms):
        if not nom: continue
        def dans(k): return int(centres[k][1] * cols / W) == i % cols and int(centres[k][0] * rows / H) == i // cols
        garde = np.isin(lab, [k + 1 for k in range(n) if tailles[k] and dans(k)])
        ecrire(np.where(garde[..., None], a, 255).astype(np.uint8), nom)

for f, nom, bas in EN_PIED:
    a = lire(f).astype(np.float32); H, W = a.shape[:2]; y1 = int(H * bas); a = a[:y1]
    rng = np.random.default_rng(7); bord = ndimage.gaussian_filter1d(rng.normal(size=W), 5); bord = bord / bord.std() * H * .003
    y = np.arange(y1)[:, None]; k = np.clip((y1 - H * .008 + bord[None, :] - y) / (H * .005), 0, 1)[..., None]
    ecrire((a * k + 255 * (1 - k)).astype(np.uint8), nom)

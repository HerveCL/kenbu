"""Portraits des personnages (Hervé, 23/12/2026) : 19 fantassins et 9 cavaliers communs à tous les clans, 4 seigneurs par clan (3 pour Kurogane et Yukishiro).

  python3 tools/portraits/personnages.py <dossier kenbu du projet> [dossier de sortie]

Les dessins (Gemini) sont dans personnages-2312/portraits-gemini/. Fantassins et cavaliers portent des cordons BLEUS, que ce script reteint
à la couleur de chaque clan ; les seigneurs sont dessinés pour leur clan. Ordre des numéros = src/engine/personnages.ts.
Deux cadrages par portrait (Hervé, 22/12/2026 : casque entier et buste, sans bord coupé net) :
  portraits/<clan>-<rang>-<n>.webp        tout le dessin (fenêtres de papier) ;
  portraits-petits/<clan>-<rang>-<n>.webp plus serré sur le visage (bandeaux).
Le fond reste blanc : le jeu fond le dessin dans le papier (mix-blend-mode: multiply).
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

SRC = Path(sys.argv[1]) / 'personnages-2312/portraits-gemini'
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).parents[2] / 'src/assets'
N, GRAND, PETIT = 800, 640, 192
CLANS = {'hishi': (143, 69, 54), 'mitsuboshi': (62, 77, 98), 'kurogane': (150, 105, 45), 'yukishiro': (214, 212, 202)}
# clans toujours adverses : montrés dans les bandeaux seulement, donc sans le grand cadrage
PETITS_SEULS = ('kurogane', 'yukishiro')
# petit cadrage : côté du carré, en part de la hauteur du dessin
SERRE = {'soldat': .84, 'cavalier': .82, 'roi': .84}


def rgb(f): return Image.open(SRC / f).convert('RGB')
def img(a): return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def arr(im): return np.asarray(im).astype(np.float32)


def cadre(im):
    """Dessin posé au bas d'un carré blanc, centré."""
    s = int(max(im.size) * 1.03); o = Image.new('RGB', (s, s), 'white'); o.paste(im, ((s - im.width) // 2, s - im.height))
    return o.resize((N, N), Image.LANCZOS)


def planche(f, c, r):
    """Les c × r bustes d'une planche, dans l'ordre de lecture."""
    im = rgb(f + '.png'); A = np.asarray(im); H, W = A.shape[:2]
    lab, n = nd.label(nd.binary_dilation(np.asarray(im.convert('L').resize((W // 4, H // 4))) < 232, iterations=2))
    t = nd.sum(lab > 0, lab, range(1, n + 1)); gros = [i + 1 for i in np.argsort(t)[::-1][:c * r]]
    centre = {i: nd.center_of_mass(lab == i) for i in gros}; gros.sort(key=lambda i: (int(centre[i][0] / (H / 4) * r), centre[i][1]))
    out = []
    for i in gros:
        m = np.asarray(img((lab == i) * 255).resize((W, H))) > 90; B = A.copy(); B[~m] = 255; y, x = np.where(m)
        out.append(cadre(Image.fromarray(B[y.min():y.max(), x.min():x.max()])))
    assert len(out) == c * r, f
    return out


def detoure(a, plein=False):
    """Garde le plus grand dessin de l'image, sur fond blanc."""
    m = a.min(2) < 226; lab, n = nd.label(nd.binary_dilation(m, iterations=3)); m = lab == 1 + int(np.argmax(nd.sum(m, lab, range(1, n + 1))))
    if plein: m = nd.binary_fill_holes(m)
    a = a.copy(); a[~m] = 255; y, x = np.where(m)
    return cadre(img(a[y.min():y.max() + 1, x.min():x.max() + 1]))


def seul(f):
    a = arr(rgb(f + '.png').resize((1024, 1024), Image.LANCZOS))
    fond = np.median(np.concatenate([a[:12].reshape(-1, 3), a[:, :12].reshape(-1, 3)]), 0)
    return detoure(np.clip(a / np.minimum(fond, 254) * 255, 0, 255))


def cicatrice_palie(a):
    """Blessure rouge vif ramenée à une vieille cicatrice."""
    r = np.clip((a[..., 0] - a[..., 1] * 1.45 - 8) / 25, 0, 1) * (np.arange(len(a))[:, None] > len(a) * .45)
    r = nd.gaussian_filter(r, 1)[..., None]; l = a.mean(2, keepdims=True)
    return a * (1 - r) + np.clip(l * np.array([1.22, 1., .86]) + 12, 0, 255) * r


def shin(im):
    """Fantassin 6 : peau trop foncée éclaircie, foulard brun terre (il ressemblait au n° 5)."""
    a = arr(im); h = arr(im.convert('HSV')); y = np.linspace(0, 1, N)[:, None]
    m = np.clip((h[..., 1] / 255 - .22) / .12, 0, 1) * (h[..., 0] * 360 / 255 < 42) * np.clip((h[..., 2] - 70) / 50, 0, 1) * np.clip((.76 - y) / .03, 0, 1)
    m = nd.gaussian_filter(m, 1)[..., None] * .7; l = (a @ np.array([.3, .59, .11], np.float32))[..., None]
    im = img(a * (1 - m) + np.clip(255 * (l / 255) ** .55, 0, 255) * np.array([1.13, .965, .83]) * m)
    a = arr(im); h = arr(im.convert('HSV')); Y, X = np.mgrid[0:N, 0:N] / N
    m = ((Y < .27) | ((X > .655) & (Y < .585))) & (a.min(2) < 235) & (h[..., 1] < 70) & ((Y < .215) | (X > .6) | (a.mean(2) < 115))
    m = nd.gaussian_filter(nd.median_filter(m.astype(np.float32), 3), .8)[..., None]
    return img(a * (1 - m) + a.mean(2, keepdims=True) * np.array([1.5, 1.2, .92]) * m)


def fondu(im):
    """Bas du dessin coupé net : fini comme un lavis."""
    a = arr(im); x = np.arange(N); b = N * (.965 - .012 * np.sin(x / 18) - .01 * np.sin(x / 46 + 1))
    m = np.clip((b[None, :] - x[:, None]) / 12, 0, 1)[..., None]
    return img(a * m + 255 * (1 - m))


def teinte(im, col, sans=()):
    """Cordons bleus (teinte 214 à 292), sous le menton seulement, à la couleur du clan. `sans` : zones (x0, y0, x1, y1) où le bleu est un lavis du dessin."""
    a = arr(im) / 255; h = arr(im.convert('HSV')); H, S, V = h[..., 0] * 360 / 255, h[..., 1] / 255, h[..., 2]; y = np.linspace(0, 1, N)[:, None]
    m = np.clip((H - 214) / 6, 0, 1) * np.clip((292 - H) / 8, 0, 1) * np.clip((S - .19) / .07, 0, 1) * np.clip((V - 30) / 20, 0, 1) * np.clip((y - .56) / .03, 0, 1)
    for x0, y0, x1, y1 in sans: m[int(y0 * N):int(y1 * N), int(x0 * N):int(x1 * N)] = 0
    m = img(m * 255).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.8)); m = arr(m)[..., None] / 255
    l = (a @ np.array([.3, .59, .11], np.float32))[..., None]
    return img((a * (1 - m) + np.clip(np.array(col, np.float32) / 255 * (l / .36), 0, 1) * m) * 255)


def ecrire(im, nom):
    a = np.asarray(im); m = a.min(2) < 232; ys, xs = np.where(m); y0, h = ys.min(), ys.max() - ys.min()
    # axe de la tête : milieu du dessin dans le quart sous le sommet du casque
    t = np.where(m[y0 + int(h * .2):y0 + int(h * .45)])[1]; tete = (np.percentile(t, 2) + np.percentile(t, 98)) / 2
    c = int(h * SERRE[nom.split('-')[1]]); o = Image.new('RGB', (c, c), 'white'); o.paste(im, (-int(tete - c / 2), -int(y0 - c * .05)))
    for d, x, n, q in (('portraits', im, GRAND, 84), ('portraits-petits', o, PETIT, 88)):
        if d == 'portraits' and nom.startswith(PETITS_SEULS): continue
        (OUT / d).mkdir(parents=True, exist_ok=True); x.resize((n, n), Image.LANCZOS).save(OUT / d / f'{nom}.webp', quality=q, method=6)


# ---------- fantassins ----------
F = {i: seul(f'v3-fantassin-{i}') for i in range(1, 19) if i not in (3, 5, 11, 14)}
F[3] = planche('fantassins-1', 3, 2)[2]; F[5] = planche('fantassins-1', 3, 2)[5]
F[14] = planche('refait-fantassins', 3, 2)[4]; F[6] = shin(F[6])
v = rgb('premiers-visages.jpg'); F[11] = detoure(cicatrice_palie(arr(detoure(arr(v.crop((v.width // 3 + 60, 0, v.width * 2 // 3 + 20, v.height // 2 - 15)))))))
v = rgb('premiers-clans.jpg'); F[19] = detoure(arr(v.crop((int(v.width * .69), int(v.height * .53), *v.size))), plein=True)
# ---------- cavaliers ----------
K = {i: seul(f'v3-cavalier-{i}') for i in range(1, 10) if i != 7}
K[7] = planche('cavaliers-2', 3, 1)[0]
# ---------- seigneurs ----------
# n° 4, bois de cerf (Hishi) et croissant doré (Mitsuboshi) : portraits d'avant la galerie, remis à la demande d'Hervé (23/12/2026)
cerf, croissant = (detoure(arr(Image.open(SRC.parents[1] / f'portraits/{f}.png').convert('RGB'))) for f in ('hishi-roi-2', 'mitsoboshi-roi-2'))
hm, r = planche('seigneurs-hishi-mitsuboshi', 3, 2), planche('refait-seigneurs-hm', 3, 1)
R = {'hishi': [planche('variante-seigneur-1', 1, 1)[0], r[0], hm[2], cerf], 'mitsuboshi': [hm[3], r[1], r[2], croissant]}
ky, k = planche('seigneurs-kurogane-yukishiro', 3, 2), planche('refait-seigneurs-k', 2, 1)
R |= {'kurogane': [k[0], k[1], ky[2]], 'yukishiro': [planche('variante-seigneur-10', 1, 1)[0], ky[4], ky[5]]}

SANS = {'soldat-15': [(.36, .8, .84, 1)], 'cavalier-1': [(.68, .86, .78, .93)]}  # lavis bleu du fer, à laisser tel quel
for clan, col in CLANS.items():
    for rang, L in (('soldat', F), ('cavalier', K)):
        for i, x in L.items(): ecrire(x if (rang, i) == ('soldat', 19) else teinte(x, col, SANS.get(f'{rang}-{i}', ())), f'{clan}-{rang}-{i}')  # n° 19 : cordons ivoire, jamais reteints
    for i, x in enumerate(R[clan], 1): ecrire(x, f'{clan}-roi-{i}')

"""Portraits des personnages (Hervé, 23 et 26/12/2026) : 19 fantassins, 9 cavaliers, 6 éclaireurs et 6 gardes du corps communs à tous les clans, 4 seigneurs par clan (3 pour Kurogane et Yukishiro, 1 pour Shiranami, Akagiri et Homura).

  python3 tools/portraits/personnages.py <dossier kenbu du projet> [dossier de sortie]

Les dessins (Gemini) sont dans sources/personnages/ (portraits-gemini/, monomi-hatamoto/, seigneurs-trois-clans/, kamon/). Tous, sauf les seigneurs, portent des cordons BLEUS, que ce script reteint
à la couleur de chaque clan ; les seigneurs sont dessinés pour leur clan. Ordre des numéros = src/engine/personnages.ts.
Deux cadrages par portrait (Hervé, 22/12/2026 : casque entier et buste, sans bord coupé net) :
  portraits/<clan>-<rang>-<n>.webp        tout le dessin (fenêtres de papier) ;
  portraits-petits/<clan>.webp            plus serré sur le visage (bandeaux), réunis en une planche par clan : le jeu en ligne n'accepte que 512 fichiers.
Places dans la planche : src/ui/portraitsPlaces.json, écrit par ce script (cases de `case` px, `cols` par rangée ; `marge` : bords prolongés, rien du voisin ne bave).
  portraits-reunis/<clan>-<rang>.webp  Shiranami, Akagiri et Homura : grands bustes réunis par rang, cinq par rangée, pour la même raison (leur seigneur, seul de son rang, reste dans portraits/).
Le fond reste blanc : le jeu fond le dessin dans le papier (mix-blend-mode: multiply).
"""
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

SRC = Path(sys.argv[1]) / 'sources/personnages/portraits-gemini'
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).parents[2] / 'src/assets'
N, GRAND, PETIT, MARGE, COLS = 800, 640, 192, 4, 8
CLANS = {'hishi': (143, 69, 54), 'mitsuboshi': (62, 77, 98), 'kurogane': (150, 105, 45), 'yukishiro': (214, 212, 202), 'shiranami': (56, 112, 106), 'akagiri': (104, 56, 88), 'homura': (170, 96, 40)}
REUNIS, GRANDS = ('shiranami', 'akagiri', 'homura'), {}
# petit cadrage : côté du carré, en part de la hauteur du dessin
SERRE = {'soldat': .84, 'cavalier': .82, 'monomi': .84, 'hatamoto': .82, 'roi': .84}
PETITS = {c: {} for c in CLANS}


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


def teinte_pale(im, col, hmax, s0, y0):
    """Cordons des éclaireurs et des gardes du corps : bleu plus gris, à ne pas confondre avec les reflets du métal (petites taches laissées telles quelles)."""
    a = arr(im) / 255; h = arr(im.convert('HSV')); H, S, V = h[..., 0] * 360 / 255, h[..., 1] / 255, h[..., 2]; y = np.linspace(0, 1, N)[:, None]
    m = np.clip((H - 212) / 4, 0, 1) * np.clip((hmax - H) / 8, 0, 1) * np.clip((S - s0) / .05, 0, 1) * np.clip((V - 30) / 20, 0, 1) * np.clip((y - y0) / .03, 0, 1)
    g = arr(img(m * 255).filter(ImageFilter.MedianFilter(3))) / 255
    lab, n = nd.label(g > .5); t = nd.sum(g > .5, lab, range(n + 1)); g = g * nd.binary_dilation((t >= 40)[lab] & (lab > 0), iterations=2)
    m = arr(img(g * 255).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.8)))[..., None] / 255
    l = (a @ np.array([.3, .59, .11], np.float32))[..., None]
    return img((a * (1 - m) + np.clip(np.array(col, np.float32) / 255 * (l / .36), 0, 1) * m) * 255)


def ecrire(im, nom):
    a = np.asarray(im); m = a.min(2) < 232; ys, xs = np.where(m); y0, h = ys.min(), ys.max() - ys.min()
    # axe de la tête : milieu du dessin dans le quart sous le sommet du casque
    t = np.where(m[y0 + int(h * .2):y0 + int(h * .45)])[1]; tete = (np.percentile(t, 2) + np.percentile(t, 98)) / 2
    c = int(h * SERRE[nom.split('-')[1]]); o = Image.new('RGB', (c, c), 'white'); o.paste(im, (-int(tete - c / 2), -int(y0 - c * .05)))
    clan, homme = nom.split('-', 1); [(OUT / d).mkdir(parents=True, exist_ok=True) for d in ('portraits', 'portraits-reunis')]; g = im.resize((GRAND, GRAND), Image.LANCZOS)
    if clan in REUNIS and not homme.startswith('roi'): GRANDS.setdefault(nom.rsplit('-', 1)[0], []).append(g)
    else: g.save(OUT / 'portraits' / f'{nom}.webp', quality=84, method=6)
    PETITS[clan][homme] = o.resize((PETIT, PETIT), Image.LANCZOS)


def planches():
    """Une planche de petits portraits par clan ; un homme a la même place dans toutes."""
    places = {h: i for i, h in enumerate(sorted({h for p in PETITS.values() for h in p}, key=lambda h: (h.startswith('roi'), h.split('-')[0], int(h.split('-')[1]))))}
    c = PETIT + 2 * MARGE; lignes = -(-len(places) // COLS); (OUT / 'portraits-petits').mkdir(parents=True, exist_ok=True)
    for clan, p in PETITS.items():
        o = Image.new('RGB', (COLS * c, lignes * c), 'white')
        for h, x in p.items(): o.paste(img(np.pad(np.asarray(x), ((MARGE, MARGE), (MARGE, MARGE), (0, 0)), mode='edge')), (places[h] % COLS * c, places[h] // COLS * c))
        o.save(OUT / 'portraits-petits' / f'{clan}.webp', quality=88, method=6)
    for nom, L in GRANDS.items():
        o = Image.new('RGB', (5 * GRAND, -(-len(L) // 5) * GRAND), 'white')
        for i, x in enumerate(L): o.paste(x, (i % 5 * GRAND, i // 5 * GRAND))
        o.save(OUT / 'portraits-reunis' / f'{nom}.webp', quality=84, method=6)
    f = OUT / ('../ui' if len(sys.argv) < 3 else '.') / 'portraitsPlaces.json'
    f.write_text(json.dumps({'case': PETIT, 'marge': MARGE, 'cols': COLS, 'lignes': lignes, 'places': places}, separators=(',', ':')) + '\n')


# ---------- fantassins ----------
F = {i: seul(f'v3-fantassin-{i}') for i in range(1, 19) if i not in (3, 5, 11, 14)}
F[3] = planche('fantassins-1', 3, 2)[2]; F[5] = planche('fantassins-1', 3, 2)[5]
F[14] = planche('refait-fantassins', 3, 2)[4]; F[6] = shin(F[6])
v = rgb('premiers-visages.jpg'); F[11] = detoure(cicatrice_palie(arr(detoure(arr(v.crop((v.width // 3 + 60, 0, v.width * 2 // 3 + 20, v.height // 2 - 15)))))))
v = rgb('premiers-clans.jpg'); F[19] = detoure(arr(v.crop((int(v.width * .69), int(v.height * .53), *v.size))), plein=True)
# ---------- cavaliers ----------
K = {i: seul(f'v3-cavalier-{i}') for i in range(1, 10) if i != 7}
K[7] = planche('cavaliers-2', 3, 1)[0]
# ---------- éclaireurs et gardes du corps ----------
M, H = ({i: seul(f'../monomi-hatamoto/{t}-{i}') for i in range(1, 7)} for t in ('monomi', 'hatamoto'))
# ---------- seigneurs ----------
# n° 4, bois de cerf (Hishi) et croissant doré (Mitsuboshi) : portraits d'avant la galerie, remis à la demande d'Hervé (23/12/2026)
cerf, croissant = (detoure(arr(Image.open(SRC.parents[1] / f'portraits/{f}.png').convert('RGB'))) for f in ('hishi-roi-2', 'mitsoboshi-roi-2'))
# n° 2 de Hishi : Kamon, tête nue, en jinbaori, l'éventail de guerre en main (Hervé, 28/12/2026) ; l'ancien, casqué, reste dans refait-seigneurs-hm
hm, r = planche('seigneurs-hishi-mitsuboshi', 3, 2), planche('refait-seigneurs-hm', 3, 1)
R = {'hishi': [planche('variante-seigneur-1', 1, 1)[0], seul('../kamon/kamon-1'), hm[2], cerf], 'mitsuboshi': [hm[3], r[1], r[2], croissant]}
ky, k = planche('seigneurs-kurogane-yukishiro', 3, 2), planche('refait-seigneurs-k', 2, 1)
R |= {'kurogane': [k[0], k[1], ky[2]], 'yukishiro': [planche('variante-seigneur-10', 1, 1)[0], ky[4], ky[5]]}
# un seul seigneur chacun, casque sobre (Hervé, 26/12/2026 : ni objet ni oreilles d'animal sur un casque)
R |= {c: [seul(f'../seigneurs-trois-clans/{c}-roi-1{s}')] for c, s in (('shiranami', '-sobre'), ('akagiri', '-sobre'), ('homura', ''))}

SANS = {'soldat-15': [(.36, .8, .84, 1)], 'cavalier-1': [(.68, .86, .78, .93)]}  # lavis bleu du fer, à laisser tel quel
for clan, col in CLANS.items():
    for rang, L in (('soldat', F), ('cavalier', K)):
        for i, x in L.items(): ecrire(x if (rang, i) == ('soldat', 19) else teinte(x, col, SANS.get(f'{rang}-{i}', ())), f'{clan}-{rang}-{i}')  # n° 19 : cordons ivoire, jamais reteints
    for rang, L, bleu in (('monomi', M, (262, .10, .56)), ('hatamoto', H, (280, .13, .36))):
        for i, x in L.items(): ecrire(teinte_pale(x, col, *bleu), f'{clan}-{rang}-{i}')
    for i, x in enumerate(R.get(clan, []), 1): ecrire(x, f'{clan}-roi-{i}')
planches()

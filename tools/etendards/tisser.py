"""Étendards des pions du plateau (Hervé, 23/12/2026) : teint la toile de chanvre et y peint l'emblème du clan, les chevrons de rang
et, dessous, le sigle de la troupe (choix d'Hervé, 25/12/2026 ; tracés de src/ui/pictosBonus.ts), et le liseré du bas ; toile écrue sans signe pour les étendards d'objectif (le jeu y écrit le kanji).
Images d'origine (Gemini) dans le dossier du projet, kenbu/sources/etendards/ : toile.jpg et signes.jpg (losange, trois points, chevron).
Signes de Shiranami, Akagiri et Homura (choix d'Hervé, 26/12/2026), emblème et bas de toile : signes-<clan>.png, même dossier.
Usage : python3 tools/etendards/tisser.py <dossier des images> src/assets/etendards"""
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

W, H = 512, 1896  # dessin ; image du jeu réduite ensuite
SORTIE = (320, 1185)
TEINTES = {'hishi': (0x8c, 0x4a, 0x3c), 'mitsuboshi': (0x47, 0x55, 0x69)}  # bengara et aigo du jeu, à peine éclaircis
ECRU, CREME, ENCRE = (214, 201, 172), (238, 227, 202), (28, 22, 19)
# Kurogane et Yukishiro (Hervé, 23/12/2026, « Fer et neige ») : emblèmes dessinés ici ; bande d'encre large au bas de la toile blanche,
# pour qu'elle ne se perde pas dans la neige
TEINTES |= {'kurogane': (0x35, 0x31, 0x2f), 'yukishiro': (0xdc, 0xdc, 0xd4)}
SIGNES = {'kurogane': (0xc2, 0x91, 0x4a), 'yukishiro': (0x2a, 0x2b, 0x30)}
BANDE = {'yukishiro': 190}
TEINTES |= {'shiranami': (0x33, 0x52, 0x4f), 'akagiri': (0x55, 0x39, 0x47), 'homura': (0xa8, 0x70, 0x3e)}
SIGNES['homura'] = (0x24, 0x1c, 0x1a)
# troupes : chevrons de rang ; le sigle vient juste sous le dernier, et laisse libre la place des étoiles (ETOILES dans etendards3d.ts)
TROUPES = {'soldat': 1, 'monomi': 1, 'cavalier': 2, 'hatamoto': 2, 'roi': 3}
CHEVRONS, PAS, SIGLE = 590, 92, 318


def carre_de_fer(c):
    im = Image.new('L', (c, c), 0); d = ImageDraw.Draw(im); d.rectangle((c * .1, c * .1, c * .9, c * .9), fill=255); d.rectangle((c * .35, c * .35, c * .65, c * .65), fill=0)
    return im


def cristal(c):
    n = 4 * c; im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im); w = round(n * .11)
    for k in range(6):
        a = k * np.pi / 3
        for x0, y0, x1, y1 in ((50, 50, 50, 5), (34, 14, 50, 30), (66, 14, 50, 30)):
            p = [((50 + (x - 50) * np.cos(a) - (y - 50) * np.sin(a)) * n / 100, (50 + (x - 50) * np.sin(a) + (y - 50) * np.cos(a)) * n / 100) for x, y in ((x0, y0), (x1, y1))]
            d.line(p, fill=255, width=w)
    return im.resize((c, c), Image.LANCZOS)


def sigle(nom, c):
    """Sigle d'une troupe dans une boîte de c pixels, en transparence."""
    texte = (Path(__file__).resolve().parents[2] / 'src/ui/pictosBonus.ts').read_text()
    w, h, d = re.search(nom + r": \{ w: (\d+), h: (\d+), d: '([^']+)'", texte[texte.index('TRACE_TROUPES'):]).groups()
    n = 3 * c; k = n / max(int(w), int(h)); plein = np.zeros((n, n), bool)
    for courbe in d.split('Z')[:-1]:
        v = [(m[0], [float(x) for x in m[1].split()]) for m in re.findall(r'([MLC])([^MLC]*)', courbe)]
        pts = []
        for cmd, x in v:
            q = np.array(x).reshape(-1, 2)
            if cmd != 'C':
                pts += list(q); continue
            for i in range(0, len(q), 3):
                a, (b, e, f) = pts[-1], q[i:i + 3]
                pts += [(1 - t) ** 3 * a + 3 * t * (1 - t) ** 2 * b + 3 * t * t * (1 - t) * e + t ** 3 * f for t in np.linspace(0, 1, 9)[1:]]
        im = Image.new('1', (n, n)); ImageDraw.Draw(im).polygon([(float(x * k + (n - int(w) * k) / 2), float(y * k)) for x, y in pts], fill=1)
        plein ^= np.array(im)  # une courbe dans une autre est un trou
    return Image.fromarray((plein * 255).astype(np.uint8)).resize((c, c), Image.LANCZOS)


def signe(src, i, largeur):
    """Signe n° i de la planche, recadré, en transparence (0 à 1)."""
    p = src.crop((i * src.width // 3, 0, (i + 1) * src.width // 3, src.height)).convert('L')
    a = 1 - np.asarray(p, np.float32) / 255
    a = np.clip((a - .25) / .5, 0, 1)
    ys, xs = np.where(a > .5)
    im = Image.fromarray((a[ys.min():ys.max() + 1, xs.min():xs.max() + 1] * 255).astype(np.uint8))
    return im.resize((largeur, round(im.height * largeur / im.width)), Image.LANCZOS)


def main(entree, sortie):
    toile = Image.open(entree + '/toile.jpg').convert('L').crop((930, 0, 1604, 2496)).resize((W, H), Image.LANCZOS)
    t = np.asarray(toile, np.float32)
    t = np.clip(1 + (t / t.mean() - 1) * 1.15, .25, 1.6)[..., None]  # trame seule, autour de 1
    planche = Image.open(entree + '/signes.jpg')
    losange, points, chevron = signe(planche, 0, 350), signe(planche, 1, 350), signe(planche, 2, 216)

    def bord(img, e=9, col=ENCRE):
        for s in (np.s_[:e], np.s_[-e:], np.s_[:, :e], np.s_[:, -e:]):
            img[s] = col
        im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).resize(SORTIE, Image.LANCZOS)
        return im

    for clan, mon in (('hishi', losange), ('mitsuboshi', points), ('kurogane', carre_de_fer(350)), ('yukishiro', cristal(350)), ('shiranami', None), ('akagiri', None), ('homura', None)):
        for troupe, n in TROUPES.items():
            a = Image.new('L', (W, H), 0)
            if mon: a.paste(mon, ((W - mon.width) // 2, 330 - mon.height // 2))
            else: a.paste(Image.open(f'{entree}/signes-{clan}.png'))
            for i in range(n):
                a.paste(chevron, ((W - chevron.width) // 2, CHEVRONS + i * PAS))
            a.paste(sigle(troupe, SIGLE), ((W - SIGLE) // 2, CHEVRONS + (n - 1) * PAS + chevron.height + 26))
            m = np.array(a, np.float32) / 255
            if mon: m[1802 - BANDE.get(clan, 32):1802] = 1
            m = (m * np.clip(t[..., 0] * 1.05, .55, 1))[..., None]
            fond = np.array(TEINTES[clan], np.float32) * t
            signes = np.array(SIGNES.get(clan, CREME), np.float32) * np.clip(t, .5, 1.12)
            bord(fond * (1 - m) + signes * m, *({'yukishiro': (24,), 'kurogane': (14, SIGNES['kurogane'])}.get(clan, ()))).save(f'{sortie}/{clan}-{troupe}.webp', quality=86, method=6)
    bord(np.array(ECRU, np.float32) * t).save(f'{sortie}/ecru.webp', quality=86, method=6)


main(*sys.argv[1:3])

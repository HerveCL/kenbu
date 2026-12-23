"""Étendards des pions du plateau (Hervé, 23/12/2026) : teint la toile de chanvre et y peint l'emblème du clan, les chevrons de rang
et le liseré du bas ; toile écrue sans signe pour les étendards d'objectif (le jeu y écrit le kanji).
Images d'origine (Gemini) dans le dossier du projet, kenbu/etendards/ : toile.jpg et signes.jpg (losange, trois points, chevron).
Usage : python3 tools/etendards/tisser.py <dossier des images> src/assets/etendards"""
import sys
import numpy as np
from PIL import Image

W, H = 512, 1896  # dessin ; image du jeu réduite ensuite
SORTIE = (320, 1185)
TEINTES = {'hishi': (0x8c, 0x4a, 0x3c), 'mitsuboshi': (0x47, 0x55, 0x69)}  # bengara et aigo du jeu, à peine éclaircis
ECRU, CREME, ENCRE = (214, 201, 172), (238, 227, 202), (28, 22, 19)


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
    losange, points, chevron = signe(planche, 0, 350), signe(planche, 1, 350), signe(planche, 2, 320)

    def bord(img):
        for s in (np.s_[:9], np.s_[-9:], np.s_[:, :9], np.s_[:, -9:]):
            img[s] = ENCRE
        im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).resize(SORTIE, Image.LANCZOS)
        return im

    for clan, mon in (('hishi', losange), ('mitsuboshi', points)):
        for n in (1, 2, 3):
            a = Image.new('L', (W, H), 0)
            a.paste(mon, ((W - mon.width) // 2, 330 - mon.height // 2))
            for i in range(n):
                a.paste(chevron, ((W - chevron.width) // 2, 760 + i * 180))
            m = np.array(a, np.float32) / 255
            m[1770:1802] = 1
            m = (m * np.clip(t[..., 0] * 1.05, .55, 1))[..., None]
            fond = np.array(TEINTES[clan], np.float32) * t
            signes = np.array(CREME, np.float32) * np.clip(t, .5, 1.12)
            bord(fond * (1 - m) + signes * m).save(f'{sortie}/{clan}-{n}.webp', quality=86, method=6)
    bord(np.array(ECRU, np.float32) * t).save(f'{sortie}/ecru.webp', quality=86, method=6)


main(*sys.argv[1:3])

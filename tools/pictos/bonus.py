#!/usr/bin/env python3
"""Découpe la planche des bonus de combat (image Gemini d'Hervé, 25/12/2026) et écrit src/ui/pictosBonus.ts : un tracé par picto.
Planche de 3 rangées (charge, deux contre un, côte à côte) et 3 dessins par rangée ; CHOIX = ceux qu'Hervé a retenus.
    python3 -m venv /tmp/v && /tmp/v/bin/pip install potracer pillow
    /tmp/v/bin/python tools/pictos/bonus.py <dossier du projet>/kenbu/sources/pictos-bonus/gemini/bonus-planche.png \\
        <dossier du projet>/kenbu/sources/pictos-ordre-repli/gemini/pictos-arene-2.png \\
        <dossier du projet>/kenbu/sources/pictos-troupes/planche.png
Deuxième planche (25/12/2026) : 2 rangées de 3, l'ordre (éventail de guerre) puis le repli (l'homme qui s'en va) ; CHOIX2 = ceux qu'Hervé a retenus.
Troisième planche (25/12/2026) : le sigle de chaque troupe, 5 rangées de 3 ; CHOIX3 = ceux qu'Hervé a retenus (TRACE_TROUPES)."""
import sys
from pathlib import Path

import numpy as np
import potrace
from PIL import Image, ImageFilter

CHOIX = {'charge': (0, 2), 'deux': (1, 0), 'cote': (2, 2)}  # rangée, colonne
CHOIX2 = {'ordre': (0, 1), 'repli': (1, 1)}
CHOIX3 = {'soldat': (0, 0), 'monomi': (1, 2), 'cavalier': (2, 2), 'hatamoto': (3, 2), 'roi': (4, 0)}
MENUS = {'deux': 900, 'garde': 900}  # détails plus petits que cette surface effacés : la gorge des lames brouillait le dessin à 40 px
ECHELLE = 3  # tracé trois fois plus grand que l'image : contours lisses, coordonnées entières



def planche(chemin):
    im = Image.open(chemin).convert('RGBA')
    return Image.alpha_composite(Image.new('RGBA', im.size, 'white'), im).convert('L')


im, im2, im3 = map(planche, sys.argv[1:4])


def case_de(rang, col, im=im, rangs=3):
    w, h = im.width / 3, im.height / rangs
    return im.crop((round(col * w), round(rang * h), round((col + 1) * w), round((rang + 1) * h)))


def garde():
    """Dessin provisoire de la garde, tiré du buste entre deux sabres : le même buste, un de ses sabres en travers devant lui."""
    noir = np.array(case_de(1, 0)) < 128
    taches, vu = [], np.zeros(noir.shape, bool)
    for y0, x0 in zip(*np.where(noir)):
        if vu[y0, x0]:
            continue
        pile, pts = [(y0, x0)], []
        vu[y0, x0] = True
        while pile:
            y, x = pile.pop()
            pts.append((y, x))
            for v, u in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= v < noir.shape[0] and 0 <= u < noir.shape[1] and noir[v, u] and not vu[v, u]:
                    vu[v, u] = True
                    pile.append((v, u))
        taches.append(np.array(pts))
    def calque(choisies):
        c = np.zeros(noir.shape, np.uint8)
        for t in choisies:
            c[t[:, 0], t[:, 1]] = 255
        return Image.fromarray(c)
    est_lame = lambda t: t[:, 1].min() < 100 or t[:, 1].max() > 240
    buste = calque([t for t in taches if not est_lame(t)])
    lame = calque([t for t in taches if t[:, 1].min() < 100])
    boite = lame.getbbox()
    lame = lame.crop(boite).resize(((boite[2] - boite[0]) * 4, (boite[3] - boite[1]) * 4), Image.LANCZOS).rotate(-47, expand=True, resample=Image.BICUBIC)
    lame = lame.resize((lame.width // 4, lame.height // 4), Image.LANCZOS)
    lame = lame.crop(lame.getbbox())
    ou = (171 - lame.width // 2, 238 - lame.height // 2)
    trou = Image.new('L', buste.size, 0)
    trou.paste(lame, ou)
    halo = trou.filter(ImageFilter.MaxFilter(15))
    out = np.where(np.array(halo) > 90, np.array(trou), np.array(buste))
    return Image.fromarray(255 - out.astype(np.uint8))


def tracer(case, menus):
    ys, xs = np.where(np.array(case) < 128)
    case = case.crop((xs.min() - 4, ys.min() - 4, xs.max() + 5, ys.max() + 5))
    case = case.resize((case.width * ECHELLE, case.height * ECHELLE), Image.LANCZOS)
    pt, d = (lambda p: f'{p.x:.0f} {p.y:.0f}'), ''
    for courbe in potrace.Bitmap(np.array(case) >= 128).trace(turdsize=menus, alphamax=1.0, opttolerance=1.2):
        d += 'M' + pt(courbe.start_point)
        for s in courbe.segments:
            d += f'L{pt(s.c)}L{pt(s.end_point)}' if s.is_corner else f'C{pt(s.c1)} {pt(s.c2)} {pt(s.end_point)}'
        d += 'Z'
    return case.width, case.height, d


def lignes(cases):
    for nom, case in cases:
        w, h, d = tracer(case, MENUS.get(nom, 60))
        print(nom, w, h, len(d))
        yield f"  {nom}: {{ w: {w}, h: {h}, d: '{d}' }},"


bonus = [(nom, case_de(*ou)) for nom, ou in CHOIX.items()] + [('garde', garde())] + [(nom, case_de(*ou, im2, 2)) for nom, ou in CHOIX2.items()]
troupes = [(nom, case_de(*ou, im3, 5)) for nom, ou in CHOIX3.items()]
Path(__file__).parents[2].joinpath('src/ui/pictosBonus.ts').write_text(
    "/* Pictos des bonus de combat et sigles des troupes (images d'Hervé, 25/12/2026). Fichier écrit par tools/pictos/bonus.py : ne pas le modifier à la main. */\n"
    "export const TRACE_BONUS = {\n" + '\n'.join(lignes(bonus)) + "\n} as const;\n"
    "export const TRACE_TROUPES = {\n" + '\n'.join(lignes(troupes)) + "\n} as const;\n", encoding='utf-8')

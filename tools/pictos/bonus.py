#!/usr/bin/env python3
"""Découpe la planche des bonus de combat (image Gemini d'Hervé, 25/12/2026) et écrit src/ui/pictosBonus.ts : un tracé par picto.
Planche de 3 rangées (charge, deux contre un, côte à côte) et 3 dessins par rangée ; CHOIX = ceux qu'Hervé a retenus.
    python3 -m venv /tmp/v && /tmp/v/bin/pip install potracer pillow
    /tmp/v/bin/python tools/pictos/bonus.py <dossier du projet>/kenbu/icones-combat-2512/gemini/bonus-planche.png"""
import sys
from pathlib import Path

import numpy as np
import potrace
from PIL import Image

CHOIX = {'charge': (0, 2), 'deux': (1, 0), 'cote': (2, 2)}  # rangée, colonne
MENUS = {'deux': 900}  # détails plus petits que cette surface effacés : la gorge des lames brouillait le dessin à 40 px
ECHELLE = 3  # tracé trois fois plus grand que l'image : contours lisses, coordonnées entières

im = Image.open(sys.argv[1]).convert('RGBA')
im = Image.alpha_composite(Image.new('RGBA', im.size, 'white'), im).convert('L')
pas = im.width / 3


def tracer(rang, col, menus):
    case = im.crop((round(col * pas), round(rang * pas), round((col + 1) * pas), round((rang + 1) * pas)))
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


lignes = []
for nom, (r, c) in CHOIX.items():
    w, h, d = tracer(r, c, MENUS.get(nom, 60))
    lignes.append(f"  {nom}: {{ w: {w}, h: {h}, d: '{d}' }},")
    print(nom, w, h, len(d))
Path(__file__).parents[2].joinpath('src/ui/pictosBonus.ts').write_text(
    "/* Pictos des bonus de combat (images d'Hervé, 25/12/2026). Fichier écrit par tools/pictos/bonus.py : ne pas le modifier à la main. */\n"
    "export const TRACE_BONUS = {\n" + '\n'.join(lignes) + "\n} as const;\n", encoding='utf-8')

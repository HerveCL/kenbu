"""Bannières de la page « Les clans » : le fanion du plateau (src/assets/etendards/<clan>-3.webp) sans ses chevrons de rang,
raccordé en fondu, avec un léger relief de plis. Usage : python3 tools/etendards/clans.py"""
from PIL import Image
import numpy as np

HAUT, BAS, FONDU = 480, 836, 40  # les chevrons sont entre ces deux lignes
for clan in ('hishi', 'mitsuboshi', 'kurogane', 'yukishiro'):
    a = np.asarray(Image.open(f'src/assets/etendards/{clan}-3.webp').convert('RGB')).astype(float)
    w = np.linspace(0, 1, FONDU)[:, None, None]
    joint = a[HAUT - FONDU:HAUT] * (1 - w) + a[BAS - FONDU:BAS] * w
    toile = np.concatenate([a[:HAUT - FONDU], joint, a[BAS:]])
    x = np.linspace(0, 1, a.shape[1])
    plis = 1 + .07 * np.sin(x * 9.5 + .6) + .04 * np.sin(x * 21)
    Image.fromarray(np.clip(toile * plis[None, :, None], 0, 255).astype('uint8')).save(f'src/assets/clans/{clan}.webp', quality=86, method=6)

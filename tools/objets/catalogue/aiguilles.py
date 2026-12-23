"""Peintures communes des pins : aiguilles.webp (quatre bouquets d'aiguilles sur fond transparent, en gris : la couleur vient du modèle)
et ecorce.webp (écorce à la plume, sans raccord). usage : python3 tools/objets/catalogue/aiguilles.py"""
import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
random.seed(5); S = 1024  # une case, dessinée deux fois plus grande que dans le jeu
OUT = 'src/assets/decor/'

def aiguille(d, x, y, a, l, w, g):
    """Une aiguille effilée, légèrement courbe, cernée d'un trait plus sombre."""
    c = random.uniform(-.25, .25); pts = []
    for i in range(7):
        t = i / 6; b = a + c * t; pts.append((x + math.cos(b) * l * t, y + math.sin(b) * l * t, w * (1 - t) ** .6 + 1.2))
    for k, (dw, col) in enumerate(((5, int(g * .42)), (0, g))):
        L, R = [], []
        for i, (px, py, pw) in enumerate(pts):
            b = a + c * i / 6 + math.pi / 2; q = pw / 2 + dw / 2; L.append((px + math.cos(b) * q, py + math.sin(b) * q)); R.append((px - math.cos(b) * q, py - math.sin(b) * q))
        d.polygon(L + R[::-1], fill=(col, col, col, 255))

def touffe(n):
    """Bouquets en étoile le long de deux ou trois rameaux (pins)."""
    im = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(im); centres = []
    for i in range(n):  # un au milieu, les autres autour
        a = i * 6.283 / (n - 1) + random.uniform(-.3, .3); r = S * (random.uniform(.2, .27) if i else 0); centres.append((S / 2 + math.cos(a) * r, S / 2 + math.sin(a) * r))
    for etage, (g0, g1, l) in enumerate(((95, 135, .23), (140, 190, .20), (195, 250, .16))):
        for cx, cy in centres:
            for i in range(26):
                a = i / 26 * 6.283 + random.uniform(-.12, .12); aiguille(d, cx, cy, a, S * l * random.uniform(.75, 1.05), 17, random.randint(g0, g1))
    return im

def rameau():
    """Rameau plumeux du cèdre : une tige qui descend et des brindilles bien séparées, pour des bords découpés."""
    im = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(im)
    for etage, (g0, g1) in enumerate(((95, 140), (165, 250))):
        for i in range(10):
            t = (i + .5 * etage) / 10; y = S * (.04 + .74 * t); x = S * (.5 + .03 * math.sin(t * 5 + etage)); l = S * (.36 * (1 - t) ** .7 + .07) * random.uniform(.8, 1.1)
            for s in (-1, 1):
                a = math.pi / 2 - s * (.95 - .35 * t) + random.uniform(-.1, .1)
                for k in range(9):
                    q = k / 8; px, py = x + math.cos(a) * l * q, y + math.sin(a) * l * q
                    for u in (-1, 1): aiguille(d, px, py, a + u * .5 + random.uniform(-.15, .15), S * .07 * (1.1 - .4 * q), 16, random.randint(g0, g1))
    return im

W = Image.new('RGBA', (2 * S, 2 * S))
for i, im in enumerate((touffe(6), touffe(7), rameau(), rameau())): W.paste(im, (i % 2 * S, i // 2 * S))
petit = W.resize((1024, 1024), Image.LANCZOS)
# la couleur déborde sous le transparent : sans cela, un liseré noir apparaît de loin
a = np.asarray(petit).astype(np.float32); al = a[..., 3:] / 255; rgb = a[..., :3]
fond = np.asarray(Image.fromarray((rgb * al).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14))).astype(np.float32) / np.maximum(np.asarray(Image.fromarray((al[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14))).astype(np.float32)[..., None] / 255, .02)
rgb = np.where(al > .05, rgb, np.clip(fond, 60, 200))
Image.fromarray(np.concatenate([rgb, a[..., 3:]], 2).clip(0, 255).astype(np.uint8), 'RGBA').save(OUT + 'aiguilles.webp', quality=82, exact=True)

# écorce : longues plaques verticales séparées de sillons à l'encre, sans raccord dans les deux sens
N = 512; g = Image.new('L', (3 * N, 3 * N), 178); d = ImageDraw.Draw(g)
def trait(x, y, l, w, c, amp):
    pts = [(x + amp * math.sin(i * .7 + x), y + l * i / 14) for i in range(15)]
    for ox in (-N, 0, N):
        for oy in (-N, 0, N):
            q = [(px + ox + N, py + oy + N) for px, py in pts]
            for i in range(14): d.line([q[i], q[i + 1]], fill=c, width=max(1, int(w * math.sin(math.pi * (i + .8) / 15.6) + 1)))
for _ in range(150): trait(random.uniform(0, N), random.uniform(0, N), random.uniform(60, 220), random.uniform(6, 16), random.randint(150, 222), 5)
for _ in range(75): trait(random.uniform(0, N), random.uniform(0, N), random.uniform(70, 260), random.uniform(3, 7), random.randint(58, 96), 6)
for _ in range(120): trait(random.uniform(0, N), random.uniform(0, N), random.uniform(20, 70), 2, random.randint(80, 130), 3)
g.crop((N, N, 2 * N, 2 * N)).filter(ImageFilter.GaussianBlur(.6)).save(OUT + 'ecorce.webp', quality=82)

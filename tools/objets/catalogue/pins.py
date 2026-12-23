"""Pins refaits (Hervé, 23/12/2026 : de près, peinture floue et feuillage en paquets). Le catalogue donne des millions de facettes et une peinture en
miettes, que l'allègement étalait. On garde la forme de l'original et on la recompose : tronc et branches, cœur sombre du feuillage, et bouquets
d'aiguilles posés sur sa surface (peintures communes : aiguilles.py). Une seule forme, une seule matière par arbre.
usage : python3 -I tools/objets/catalogue/lire.py <original.glb> <dossier>/<nom>, puis python3 tools/objets/catalogue/pins.py <dossier> <nom> <nom dans le jeu>"""
import sys, os, json, base64, subprocess, numpy as np
from PIL import Image
d, src, nom = sys.argv[1:4]; rng = np.random.default_rng(7); F = f'{d}/{src}'
R = {  # vert et écorce de chaque arbre ; pas entre les bouquets, taille des bouquets (part de la hauteur) ; sorte (0 touffe, 2 rameau) ; facettes
    'cedre': dict(vert=(124, 140, 98), bois=(116, 98, 79), pas=.0185, t=.046, sorte=2, bois_f=2600, coeur_f=2200),
    'pinhaut': dict(vert=(110, 124, 78), bois=(124, 106, 86), pas=.027, t=.043, sorte=0, bois_f=2600, coeur_f=2600),
    'pin': dict(vert=(104, 120, 78), bois=(126, 108, 87), pas=.036, t=.054, sorte=0, bois_f=5200, coeur_f=2600),
    'matsu': dict(vert=(114, 124, 74), bois=(122, 103, 82), pas=.031, t=.048, sorte=0, bois_f=4200, coeur_f=2600),
    'pinroche': dict(vert=(108, 121, 75), bois=(114, 100, 84), pas=.021, t=.041, sorte=0, bois_f=6000, coeur_f=2600),
}[nom]
P = np.fromfile(F + '.pos', np.float32).reshape(-1, 3); U = np.fromfile(F + '.uv', np.float32).reshape(-1, 2); N = np.fromfile(F + '.nor', np.float32).reshape(-1, 3); I = np.fromfile(F + '.idx', np.uint32).reshape(-1, 3)
lo, hi = P.min(0), P.max(0); H = hi[1] - lo[1]; P = (P - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) / H; P = P.astype(np.float32); size = ((hi - lo) / H)
im = np.asarray(Image.open(F + '.jpg')); th, tw = im.shape[:2]; ux = np.clip((U[:, 0] * tw).astype(int), 0, tw - 1); uy = np.clip((U[:, 1] * th).astype(int), 0, th - 1)
C = im[uy, ux].astype(np.float32)
# feuillage ou bois : le vert domine, à la majorité du voisinage (la peinture est en miettes)
vert = (C[:, 1] > C[:, 0] * (1.0 if nom == 'cedre' else 1.02)) & (C[:, 1] > C[:, 2] * 1.0)
G = 72; g = np.clip(((P + [.8, 0, .8]) * G).astype(int), 0, [int(1.6 * G), G, int(1.6 * G)]); dim = (int(1.6 * G) + 1, G + 1, int(1.6 * G) + 1); k = np.ravel_multi_index(g.T, dim)
nb = np.bincount(k, minlength=np.prod(dim)).reshape(dim).astype(np.float32); nv = np.bincount(k, vert, minlength=np.prod(dim)).reshape(dim).astype(np.float32)
def flou(a, n=1):
    for _ in range(n):
        for ax in range(3): a = (np.roll(a, 1, ax) + 2 * a + np.roll(a, -1, ax)) / 4
    return a
part = flou(nv) / np.maximum(flou(nb), 1e-3); feuille = part.ravel()[k] > .5
if nom == 'pinroche': feuille &= (P[:, 1] > .54) & ~((np.abs(P[:, 0] + .02) < .11) & (np.abs(P[:, 2]) < .12) & (P[:, 1] < .7))  # veines vertes de l'écorce : du bois
f3 = feuille[I].sum(1) >= 2; socle = (P[I[:, 0], 1] < .16) & (np.hypot(P[I[:, 0], 0], P[I[:, 0], 2]) > .13) & (nom == 'matsu')  # le matsu vient avec un disque de terre : retiré
if nom == 'pinroche':  # son rocher ne ressemblait pas aux nôtres (Hervé, 23/12/2026) : retiré ; on garde l'arbre, coupé juste sous ses racines
    m = P[I].mean(1); x, y, z = m.T; pied = (y > .245) & (x > -.225) & (x < -.02 + np.maximum(0, y - .32) * 1.5) & (z > -.1 - np.maximum(0, y - .3) * .3) & (z < .2); socle = (y < .41) & ~pied
print(nom, 'feuillage', round(f3.mean(), 2), 'taille', size.round(2))

def alleger(tri, suf, but, sloppy):
    u, inv = np.unique(tri, return_inverse=True); P[u].tofile(f'{F}{suf}.pos'); N[u].tofile(f'{F}{suf}.nor'); inv.reshape(-1).astype(np.uint32).tofile(f'{F}{suf}.idx')
    subprocess.run(['node', 'tools/objets/catalogue/allege-pins.mjs', F + suf, str(but), '1' if sloppy else ''], check=True)
    r = np.fromfile(f'{F}{suf}-f.ref', np.uint32); return u[r], np.fromfile(f'{F}{suf}-f.idx', np.uint32)
vb, ib = alleger(I[~f3 & ~socle], '-bois', R['bois_f'], False); vc, ic = alleger(I[f3 & ~socle], '-coeur', R['coeur_f'], True)

# ombre du feuillage : place prise autour de chaque point ; ce qui est enfoui est sombre, ce qui dépasse vers le ciel est clair
occ = (np.bincount(k[feuille], minlength=np.prod(dim)).reshape(dim) > 0).astype(np.float32); doux = flou(occ, 5)
grad = np.stack(np.gradient(doux), -1)
def lire(a, p): q = np.clip(np.round((p + [.8, 0, .8]) * G).astype(int), 0, np.array(dim) - 1); return a[q[:, 0], q[:, 1], q[:, 2]]
def dehors(p): v = -lire(grad, p); return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-6)
def jour(p): v = dehors(p); return np.clip(1.15 - 1.5 * lire(doux, p + v * .02 + [0, .03, 0]) / doux.max(), 0, 1) * (.72 + .28 * (v[:, 1] * .5 + .5))

# bouquets : points du feuillage bien répartis, seulement là où l'on voit
cand = np.flatnonzero(feuille); cand = rng.permutation(cand)[:90000]; p = P[cand]; j = jour(p); garde = j > .16; cand, p, j = cand[garde], p[garde], j[garde]
pas = R['pas']; case = {}; pris = []
for i in range(len(p)):
    c = tuple((p[i] // pas).astype(int)); ok = True
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                for q in case.get((c[0] + dx, c[1] + dy, c[2] + dz), ()):
                    if ((p[q] - p[i]) ** 2).sum() < pas * pas: ok = False; break
                if not ok: break
            if not ok: break
        if not ok: break
    if ok: case.setdefault(c, []).append(i); pris.append(i)
p, j = p[pris], j[pris]; v = dehors(p); n = len(p)
cp, cn, cu, cc, cx = [], [], [], [], []; base = np.array(R['vert'], np.float32)
def teinte(lum, h): return base * (.42 + .86 * lum)[:, None] * (1 + np.stack([.05 * lum, .03 * lum, -.08 * lum], 1)) * h[:, None]
teint = teinte(j, rng.uniform(.88, 1.12, n))
for i in range(n):
    s = R['t'] * rng.uniform(.8, 1.2); no = v[i] + rng.normal(0, .28, 3) + [0, .35, 0]; no /= np.linalg.norm(no)
    lx = 1.
    if R['sorte'] == 2:  # rameau : il part du tronc vers le dehors et retombe
        bas = np.array([p[i][0], 0, p[i][2]]); ray = np.linalg.norm(bas); s *= .5 + .7 * min(1, ray / .2); lx = .5  # étroit, et court vers la cime : le cèdre garde sa pointe
        bas = bas / max(ray, 1e-3) + [0, -.45, 0] + rng.normal(0, .2, 3); w = bas - no * (bas @ no)
    else: w = rng.normal(0, 1, 3); w -= no * (w @ no)
    w /= np.linalg.norm(w); u = np.cross(no, w); q = R['sorte'] + int(rng.integers(2)); u0, v0 = q % 2 * .5, q // 2 * .5; b = len(cp)
    for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1), (0, 0)):
        cp.append(p[i] + (u * x * lx + w * y) * s + no * s * (.12 if x == 0 else -.30)); m = no * .6 + v[i] * .5 + u * x * .3 + w * y * .3; cn.append(m / np.linalg.norm(m))
        cu.append((u0 + .5 * (x * .985 + 1) / 2, v0 + .5 * (y * .985 + 1) / 2)); cc.append(teint[i])
    cx += [b, b + 1, b + 4, b + 1, b + 2, b + 4, b + 2, b + 3, b + 4, b + 3, b, b + 4]
# cœur : rentré sous les bouquets, sombre
pc = P[vc] - dehors(P[vc]) * R['t'] * .55; colc = base * (.30 + .30 * jour(P[vc]))[:, None]
# bois : teinte de l'écorce, plus claire ou plus sombre comme la peinture d'origine (lissée) 
lum = C @ np.array([.3, .59, .11], np.float32); sl = np.bincount(k, lum, minlength=np.prod(dim)).reshape(dim); ml = flou(sl, 1) / np.maximum(flou(nb, 1), 1e-3); lb = lire(ml, P[vb]); lb = np.clip(lb / np.median(lb), .72, 1.25)
colb = np.array(R['bois'], np.float32) * lb[:, None]; kb = np.zeros(len(vb))
ab = np.clip(1 - .55 * lire(doux, P[vb]) / doux.max(), .5, 1); colb *= ab[:, None]
pos = np.concatenate([P[vb], pc, np.array(cp)]); nor = np.concatenate([N[vb], dehors(P[vc]), np.array(cn)]); uv = np.concatenate([np.zeros((len(vb) + len(vc), 2)), np.array(cu)])
col = np.concatenate([np.c_[colb, np.zeros(len(vb))], np.c_[colc, np.full(len(vc), 128)], np.c_[np.array(cc), np.full(len(cp), 255)]]).clip(0, 255).round().astype(np.uint8)
idx = np.concatenate([ib, ic + len(vb), np.array(cx) + len(vb) + len(vc)]).astype(np.uint32)
pos[:, 1] = np.maximum(pos[:, 1] - (.245 if nom == 'pinroche' else 0), 0); pos /= pos[:, 1].max()  # 1 de haut, bouquets compris
pos[:, [0, 2]] -= ((pos.min(0) + pos.max(0)) / 2)[[0, 2]]  # centré, comme les autres modèles
a, b = pos.min(0), pos.max(0); a[1] = 0; b[0] = max(b[0], -a[0]); a[0] = -b[0]; b[2] = max(b[2], -a[2]); a[2] = -b[2]; s = b - a
E = lambda x: base64.b64encode(x.tobytes()).decode(); big = len(pos) > 65535
json.dump({'v': 3, 'size': [round(float(x), 4) for x in s], 'big': bool(big), 'pos': E(np.round((pos - (a + b) / 2) / (s / 2) * 32767).clip(-32767, 32767).astype('<i2')), 'uv': E(np.round(uv * 65535).astype('<u2')),
           'nor': E(np.round(np.clip(nor, -1, 1) * 127).astype('i1')), 'col': E(col), 'idx': E(idx.astype('<u4' if big else '<u2'))}, open(f'src/assets/decor/{nom}.json', 'w'))
print(nom, 'bouquets', n, 'bois', len(ib) // 3, 'cœur', len(ic) // 3, 'facettes', len(idx) // 3, 'taille', s.round(3), os.path.getsize(f'src/assets/decor/{nom}.json') // 1024, 'Ko')

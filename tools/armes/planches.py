"""Pièces des armes du clan : découpe les quatre planches d'Hervé (Gemini, 26/12/2026), fond et ombre peinte retirés, puis range les objets
l'un sous l'autre dans une seule image par genre (le jeu en ligne n'accepte que 512 fichiers).
Usage : python3 tools/armes/planches.py <dossier des planches>  (« six poignées.png », « six masses.png », « gardes.png », « 6 yumi.png »)
Écrit src/assets/armes-clan/*.webp et src/ui/armesPieces.json (taille et place `t` de chaque objet dans sa planche ; pour une poignée, hauteur du milieu du laiton, où la lame s'emboîte).
Les lames ne sont pas des images : src/ui/dessinArmes.ts les dessine, trempe par trempe."""
import json, sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
D = sys.argv[1]; R = os.path.join(os.path.dirname(__file__), '..', '..'); SORTIE = os.path.join(R, 'src/assets/armes-clan')

def ouvre(n):
    im = Image.open(os.path.join(D, n)).convert('RGBA'); f = Image.new('RGBA', im.size, 'white'); f.alpha_composite(im); return np.asarray(f.convert('RGB')).copy()
def sans_fond(a, trous=False):
    L = a.mean(2); sat = a.max(2).astype(int) - a.min(2)
    lab, _ = nd.label((L > 135) & (sat < 26)); bord = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}
    fond = np.isin(lab, list(bord))
    if trous: fond |= (L > 205) & (sat < 26)
    # petits jours blancs (anneaux) à l'intérieur d'un objet
    bl, k = nd.label(L > 242); t = nd.sum(L > 242, bl, range(1, k + 1)); fond |= nd.binary_dilation(np.isin(bl, [i + 1 for i, v in enumerate(t) if v > 60]))
    # ne garder que les vrais objets
    ob, k = nd.label(~fond); t = nd.sum(~fond, ob, range(1, k + 1)); fond |= np.isin(ob, [i + 1 for i, v in enumerate(t) if v < 1500])
    al = np.where(fond, 0, 255).astype(np.uint8); pres = nd.binary_dilation(fond, iterations=2) & ~fond
    al = np.where(pres, np.clip((235 - L) * 1.6, 0, 255), al).astype(np.uint8)
    b = a.copy(); b[pres] = np.minimum(b[pres], 70); return np.dstack([b, al])
def fond_blanc(a):
    # planche sans ombre : tout le blanc part, la corde fine reste
    L = a.mean(2); sat = a.max(2).astype(int) - a.min(2); bl, k = nd.label((L > 228) & (sat < 22))
    t = nd.sum(bl > 0, bl, range(1, k + 1)); fond = np.isin(bl, [i + 1 for i, v in enumerate(t) if v > 150]); pres = nd.binary_dilation(fond) & ~fond
    al = np.where(fond, 0, 255); al = np.where(pres, np.clip((250 - L) * 2, 0, 255), al).astype(np.uint8)
    b = a.copy(); b[pres] = np.minimum(b[pres], 120); return np.dstack([b, al])
def boites(o):
    lab, _ = nd.label(o[..., 3] > 0); return [s for i, s in enumerate(nd.find_objects(lab)) if (lab[s] == i + 1).sum() > 3000]

pieces = {'poignees': [], 'gardes': [], 'yumi': [], 'kanabo': []}; objets = {g: [] for g in pieces}; JOUR = 4 # écart entre deux objets
def ecrire(genre, i, a, **plus):
    t = sum(o.shape[0] + JOUR for o in objets[genre]); objets[genre].append(a); pieces[genre].append({'w': a.shape[1], 'h': a.shape[0], 't': t, **plus})
os.makedirs(SORTIE, exist_ok=True)
P = ouvre('six poignées.png')
# chaque poignée : ses lignes sur la planche, et la colonne où finit le laiton (la lame peinte au-delà est remplacée par la nôtre)
for i, ((y0, y1), fx) in enumerate(zip([(28, 158), (164, 294), (300, 422), (428, 558), (564, 698), (690, 850)], [773, 774, 771, 777, 778, 1043])):
    o = sans_fond(P[y0:y1].copy()); o[:, fx:] = 0; x0 = np.where(o[..., 3].any(0))[0][0]
    c = np.where(o[:, fx - 8, 3] > 120)[0]; ecrire('poignees', i, o[:, x0:fx], y=float((c[0] + c[-1]) / 2))
K = sans_fond(ouvre('six masses.png'))
for i, s in enumerate(sorted(boites(K), key=lambda s: s[0].start)): ecrire('kanabo', i, K[s])
G = sans_fond(ouvre('gardes.png'), True)
for i, s in enumerate(sorted(boites(G), key=lambda s: (s[0].start // 250, s[1].start))): ecrire('gardes', i, G[s])
Y = fond_blanc(ouvre('6 yumi.png'))
for i, s in enumerate(sorted(boites(Y), key=lambda s: s[0].start)): ecrire('yumi', i, Y[s])
for g, l in objets.items():
    p = np.zeros((sum(a.shape[0] + JOUR for a in l), max(a.shape[1] for a in l), 4), np.uint8)
    for a, m in zip(l, pieces[g]): p[m['t']:m['t'] + a.shape[0], :a.shape[1]] = a
    Image.fromarray(p, 'RGBA').save(os.path.join(SORTIE, g + '.webp'), quality=88, method=6, alpha_quality=95)
json.dump(pieces, open(os.path.join(R, 'src/ui/armesPieces.json'), 'w'), separators=(',', ':')); print({k: len(v) for k, v in pieces.items()})

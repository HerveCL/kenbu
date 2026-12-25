"""Kenbu – figurines animées (Meshy, squelette Mixamo, déposées par Hervé le 18/12/2026) préparées pour le jeu.

Le jeu publié ne lit pas les .glb : on garde le maillage (sommets entiers, texture ravivée comme les figurines fixes),
le squelette (os, pose de repos, matrices inverses de liaison) et quelques animations choisies par rôle (attente, marche,
coup, tir, coup reçu, mort), rééchantillonnées à 20 images/s, les pistes immobiles retirées, les rotations sur 16 bits.

Usage : python3 -I tools/objets/bake-anim.py <fichier.glb> <sortie sans extension> role=Animation ...
Cavalier (Hervé, 21/12/2026) : cavalier et cheval sont deux figurines : `assis=1` pour le cavalier (jambes et hanches figées
dans sa pose assise, il ne garde que les gestes du haut du corps), rôles turnL/turnR pour le cheval (pas sur place, sans le
quart de tour, que le jeu fait lui-même).
Geste absent du fichier (Hervé, 25/12/2026 : la marche prudente de l'éclaireur n'était que dans celui de Hishi) : role=autre.glb#Animation
le prend à une autre figurine au même squelette, chaque os gardant sa propre pose de repos.
ex.   : python3 -I tools/objets/bake-anim.py daimyo.glb src/assets/figurines-anim/roi-hishi idle=Idle_11 walk=Walking attack=Attack hit=Hit_Reaction death=Dead
"""
import base64, io, json, struct, sys
import numpy as np
from PIL import Image

FPS = 20
TEX = 1024
TEX_SAT, TEX_GAMMA = 1.35, 0.85
ROOT_XZ = {'attack': 0.5, 'death': 0.4}  # part du déplacement au sol des hanches gardée, par rôle  # comme tools/objets/bake.ts (figurines fixes)

src, out, roles = sys.argv[1], sys.argv[2], dict(a.split('=', 1) for a in sys.argv[3:])
HD, HAUT = roles.pop('hd', None), roles.pop('haut', None)  # forme fine (voir hd.py) : simplifiée et original détaillé
ASSIS = roles.pop('assis', None) == '1'  # cavalier : jambes et hanches gardées dans la pose de repos (assis en selle)
LEGS = ('UpLeg', 'Leg', 'Foot', 'ToeBase', 'Toe_End')
LEGER = roles.pop('leger', None) == '1'  # version légère d'une figurine sans squelette à elle : poids recopiés comme la version fine, mais petite peinture et pas de relief
if HD and not LEGER: TEX = 2048


def lire(f):
    b = open(f, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; o = 20 + jl + 8
    return json.loads(b[20:20 + jl]), b[o:o + struct.unpack('<I', b[20 + jl:24 + jl])[0]]


j, BIN = lire(src)

CT = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32, 5122: np.int16, 5120: np.int8}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def acc(i, j=j, BIN=BIN):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
    dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]
    start = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', 0)
    if stride and stride != dt.itemsize * n:
        raw = np.frombuffer(BIN, np.uint8, a['count'] * stride, start).reshape(a['count'], stride)[:, :dt.itemsize * n]
        arr = np.frombuffer(raw.tobytes(), dt).reshape(a['count'], n)
    else:
        arr = np.frombuffer(BIN, dt, a['count'] * n, start).reshape(a['count'], n)
    if a.get('normalized'):
        arr = arr.astype(np.float32) / np.iinfo(dt).max
    return arr


b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()

mesh_node = next(n for n in j['nodes'] if 'mesh' in n)
prim = j['meshes'][mesh_node['mesh']]['primitives'][0]
P = acc(prim['attributes']['POSITION']).astype(np.float64)
U = acc(prim['attributes']['TEXCOORD_0'])
J = acc(prim['attributes']['JOINTS_0']).astype(np.uint8)
W = acc(prim['attributes']['WEIGHTS_0']).astype(np.float64)
I = acc(prim['indices']).reshape(-1)
if HD:  # forme fine : poids recopiés depuis la figurine animée, peinture et relief de l'original
    import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import hd
    from glbread import Glb
    Ph, Uh, _, Ih = hd.mesh(Glb(HD)); Go = Glb(HAUT); Po, Uo, No, Io = hd.mesh(Go)
    sc, off, med, p99 = hd.align(Po, P); print('alignement : écart médian %.1f mm, 99 %% sous %.1f mm' % (med * 1000, p99 * 1000))
    Ph, Po = Ph * sc + off, Po * sc + off
    Nh = hd.vertex_normals(Ph, Ih)
    J, W, dmed, dmax = hd.transfer_weights(Ph, Nh, P, I.reshape(-1, 3).astype(np.int64), J, W)
    print('poids recopiés : écart médian %.1f mm, max %.1f mm' % (dmed * 1000, dmax * 1000))
    if not LEGER: RELIEF, cov = hd.bake_normals(Ph, Uh, Ih, Po, Uo, Io, No, TEX); print('relief : %.0f %% de la texture couverte' % (cov * 100))
    P, U, I = Ph, Uh.astype(np.float32), Ih.reshape(-1)
    TEXIMG = Go.image(0)
skin = j['skins'][mesh_node['skin']]
joints = skin['joints']
parent = {c: i for i, n in enumerate(j['nodes']) for c in n.get('children', [])}
bones = []
for ni in joints:
    n = j['nodes'][ni]
    p = parent.get(ni)
    bones.append({'n': n['name'].replace('mixamorig:', ''), 'p': joints.index(p) if p in joints else -1,
                  't': n.get('translation', [0, 0, 0]), 'r': n.get('rotation', [0, 0, 0, 1]), 's': n.get('scale', [1, 1, 1])})
ibm = acc(skin['inverseBindMatrices']).astype(np.float64)


def qmul(a, b):
    x1, y1, z1, w1 = a; x2, y2, z2, w2 = b
    return np.array([w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2,
                     w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2])


def qrot(q, v):
    return qmul(qmul(q, np.r_[v, 0]), q * np.array([-1, -1, -1, 1]))[:3]


# Nœuds parents qui ne sont pas des os (cavalier Meshy : « Armature » à l'échelle 0,01, os en centimètres) :
# leur transformation est reportée sur les os racines (rotation, échelle uniforme, translation).
ROOT_T = {}  # os racine -> (rotation, échelle, translation) du parent, pour ses pistes
for bi, ni in enumerate(joints):
    if bones[bi]['p'] >= 0: continue
    qa, sa, ta = np.array([0, 0, 0, 1.0]), 1.0, np.zeros(3)
    p = parent.get(ni)
    while p is not None:
        n = j['nodes'][p]; qp = np.array(n.get('rotation', [0, 0, 0, 1.0])); sp = float(n.get('scale', [1, 1, 1])[0]); tp = np.array(n.get('translation', [0, 0, 0.0]))
        ta = tp + sp * qrot(qp, ta); qa = qmul(qp, qa); sa = sp * sa  # parent ∘ cumul
        p = parent.get(p)
    if sa != 1 or np.abs(qa[:3]).max() > 1e-9 or np.abs(ta).max() > 1e-9:
        b0 = bones[bi]
        b0['t'] = list(ta + sa * qrot(qa, np.array(b0['t'])))
        b0['r'] = list(qmul(qa, np.array(b0['r'])))
        b0['s'] = list(np.array(b0['s']) * sa)
        ROOT_T[bi] = (qa, sa, ta)
# Figurine posée sur le sol : le jeu suppose le bas du maillage à 0 (cheval Meshy : centré sur son milieu)
DY = -float(P[:, 1].min()) if P[:, 1].min() < -1e-3 else 0.0
if DY:
    P = P.copy(); P[:, 1] += DY
    for bi, b0 in enumerate(bones):
        if b0['p'] < 0: b0['t'][1] += DY
    T = np.eye(4); T[1, 3] = -DY
    ibm = np.stack([(m.reshape(4, 4).T @ T).T.reshape(-1) for m in ibm])
ibm = ibm.astype(np.float32)
for b0 in bones: b0['t'], b0['r'], b0['s'] = [float(x) for x in b0['t']], [float(x) for x in b0['r']], [float(x) for x in b0['s']]

H = float(P[:, 1].max())  # hauteur (mètres) : le jeu ramène la figurine à 1 de haut
size = [float(np.abs(P[:, 0]).max() * 2), H, float(np.abs(P[:, 2]).max() * 2)]
q = np.stack([P[:, 0] / (size[0] / 2), P[:, 1] / size[1] * 2 - 1, P[:, 2] / (size[2] / 2)], 1)
q = np.round(np.clip(q, -1, 1) * 32767).astype(np.int16)
uq = np.round(np.clip(U, 0, 1) * 65535).astype(np.uint16)
W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
wq = np.round(W * 255).astype(np.int32)
wq[:, 0] += 255 - wq.sum(1)  # somme exacte de 255
big = len(P) > 65535
idx = I.astype(np.uint32 if big else np.uint16)

anims = {a['name']: a for a in j['animations']}
autres = {}  # fichiers auxquels on emprunte un geste
clips = {}
for role, name in roles.items():
    tracks = []; dur = 0.0; jo, bo = j, BIN
    if '#' in name:
        f, name = name.rsplit('#', 1); jo, bo = autres[f] if f in autres else autres.setdefault(f, lire(f))
        a = next(x for x in jo['animations'] if x['name'] == name); par_nom = {j['nodes'][n]['name']: n for n in joints}
    else: a = anims[name]
    for ch in a['channels']:
        node = ch['target']['node']; path = ch['target']['path']
        no = jo['nodes'][node]
        if jo is not j: node = par_nom.get(no['name'], -1)
        if node not in joints: continue
        s = a['samplers'][ch['sampler']]
        t = acc(s['input'], jo, bo).reshape(-1).astype(np.float64); v = acc(s['output'], jo, bo).astype(np.float64)
        dur = max(dur, float(t[-1]))
        if jo is not j and path == 'rotation':  # écart à la pose de repos de l'autre figurine, reporté sur la nôtre
            ici = qmul(np.array(no.get('rotation', [0, 0, 0, 1.0])) * np.array([-1, -1, -1, 1]), np.array(j['nodes'][node].get('rotation', [0, 0, 0, 1.0])))
            v = np.stack([qmul(x, ici) for x in v])
        elif jo is not j and path == 'translation':
            la, ici = np.array(no.get('translation', [0, 0, 0.0])), np.array(j['nodes'][node].get('translation', [0, 0, 0.0]))
            v = ici + (v - la) * (np.linalg.norm(ici) / max(1e-6, np.linalg.norm(la)))
        if path == 'scale': continue  # échelles fixes chez Meshy : inutiles
        rest = np.array(j['nodes'][node].get('rotation' if path == 'rotation' else 'translation', [0, 0, 0, 1] if path == 'rotation' else [0, 0, 0]))
        if np.abs(v - v[0]).max() < 1e-4 and np.abs(v[0] - rest).max() < 1e-4 * max(1, np.abs(rest).max()): continue  # piste immobile, à la pose de repos
        bi = joints.index(node)
        if ASSIS and (bones[bi]['n'] == 'Hips' or bones[bi]['n'].startswith(('Left', 'Right')) and bones[bi]['n'].endswith(LEGS)): continue
        if path == 'translation' and bones[bi]['p'] >= 0 and bones[bi]['n'] not in ('Hips', 'hips'): continue  # les autres os gardent leur longueur
        if bi in ROOT_T:  # parent reporté sur l'os racine
            qa, sa, ta = ROOT_T[bi]
            v = np.stack([qmul(qa, x) for x in v]) if path == 'rotation' else np.stack([ta + sa * qrot(qa, x) for x in v])
        if path == 'translation' and bones[bi]['p'] < 0: v = v + np.array([0, DY, 0])
        if role.startswith('turn') and path == 'rotation' and bones[bi]['p'] < 0:  # demi-tour du cheval : le jeu tourne la figurine lui-même,
            for k in range(len(v)):  # on ne garde que les pas (rotation de la racine autour de la verticale retirée)
                fw = qrot(v[k], np.array([0, 0, 1.0])); yaw = np.arctan2(fw[0], fw[2])
                v[k] = qmul(np.array([0, -np.sin(yaw / 2), 0, np.cos(yaw / 2)]), v[k])
        tracks.append((bi, path, t, v))
    n = max(2, int(round(dur * FPS)) + 1); tt = np.linspace(0, dur, n)
    out_tracks = []
    for bi, path, t, v in tracks:
        r = np.stack([np.interp(tt, t, v[:, c]) for c in range(v.shape[1])], 1)
        if path == 'rotation':
            for k in range(1, n):  # même hémisphère que la clé précédente (interpolation sans saut)
                if np.dot(r[k], r[k - 1]) < 0: r[k] = -r[k]
            r /= np.linalg.norm(r, axis=1, keepdims=True)
            out_tracks.append({'b': bi, 'k': 'r', 'v': b64(np.round(r * 32767).astype(np.int16))})
        else:
            # la figurine reste sur sa case : le déplacement au sol des hanches est retiré (coup reçu : 1 m en arrière chez Meshy),
            # sauf un peu d'élan pour le coup et la chute ; la hauteur (accroupi, à terre) est gardée
            k = ROOT_XZ.get(role, 0.0)
            r[:, 0] = r[0, 0] + (r[:, 0] - r[0, 0]) * k; r[:, 2] = r[0, 2] + (r[:, 2] - r[0, 2]) * k
            out_tracks.append({'b': bi, 'k': 't', 'v': b64(r.astype(np.float32))})
    clips[role] = {'name': name, 'd': dur, 'n': n, 'tr': out_tracks}

img = TEXIMG.convert('RGB') if HD else Image.open(io.BytesIO(BIN[j['bufferViews'][j['images'][0]['bufferView']]['byteOffset']:][:j['bufferViews'][j['images'][0]['bufferView']]['byteLength']])).convert('RGB')
img = img.resize((TEX, TEX), Image.LANCZOS)
a = np.asarray(img).astype(np.float64) / 255
y = (0.3 * a[..., 0] + 0.59 * a[..., 1] + 0.11 * a[..., 2])[..., None]
a = np.power(np.clip(y + (a - y) * TEX_SAT, 0, 1), TEX_GAMMA)
Image.fromarray(np.round(a * 255).astype(np.uint8)).save(out + '.webp', 'WEBP', quality=90)
if HD and not LEGER: Image.fromarray(RELIEF).save(out + '-relief.webp', 'WEBP', quality=90)

d = {'v': 1, 'size': size, 'pos': b64(q), 'uv': b64(uq), 'idx': b64(idx), 'big': big, 'j': b64(J), 'w': b64(wq.astype(np.uint8)),
     'bones': bones, 'ibm': b64(ibm), 'fps': FPS, 'clips': clips}
if HD: d['lisse'] = True
open(out + '.json', 'w').write(json.dumps(d, separators=(',', ':')))
import os
print(out, len(P), 'sommets', len(I) // 3, 'triangles', len(bones), 'os', {k: (c['name'], len(c['tr']), 'pistes') for k, c in clips.items()},
      os.path.getsize(out + '.json') // 1024, 'Ko +', os.path.getsize(out + '.webp') // 1024, 'Ko')

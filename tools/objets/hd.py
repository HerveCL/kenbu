"""Kenbu – figurine animée plus fine (Hervé, 21/12/2026 : personnages 3D un peu faibles).

Le fichier animé de Meshy (après « Rig ») n'a qu'environ 10 000 facettes. On garde son squelette et ses gestes, mais on lui
donne la forme de l'original détaillé, simplifiée à environ 60 000 facettes (gltf-transform, voir LISEZMOI), avec :
  - les poids du squelette recopiés depuis la figurine animée (point le plus proche de sa surface) ;
  - la vraie peinture de Meshy en 2048 px ;
  - une « carte de relief » (normal map, repère de la surface) calculée depuis l'original de 1 à 2 millions de facettes :
    la lumière fait réapparaître les détails sculptés (laçage, plaques, plis) sans alourdir la forme.

Utilisé par bake-anim.py (arguments hd=<simplifié.glb> haut=<original _texture.glb>). Numpy, Pillow et SciPy, sans navigateur.
"""
import numpy as np
from scipy.spatial import cKDTree

from glbread import Glb


def mesh(g: Glb):
    p = g.j['meshes'][0]['primitives'][0]
    a = p['attributes']
    P = g.acc(a['POSITION']).astype(np.float64)
    U = g.acc(a['TEXCOORD_0']).astype(np.float64)
    N = g.acc(a['NORMAL']).astype(np.float64) if 'NORMAL' in a else None
    I = g.acc(p['indices']).reshape(-1, 3).astype(np.int64)
    return P, U, N, I


def align(src: np.ndarray, dst: np.ndarray, iters=10):
    """Échelle et décalage qui posent `src` (original) sur `dst` (figurine animée) : boîtes, puis ajustement (plus proches points)."""
    cs, cd = (src.min(0) + src.max(0)) / 2, (dst.min(0) + dst.max(0)) / 2
    s = (dst.max(0) - dst.min(0))[1] / (src.max(0) - src.min(0))[1]
    scale, off = s, cd - cs * s
    sub = src[:: max(1, len(src) // 200000)]
    for _ in range(iters):
        q = sub * scale + off
        t = cKDTree(q)
        d, i = t.query(dst)
        m = d < np.percentile(d, 90)
        A, B = q[i[m]], dst[m]
        ca, cb = A.mean(0), B.mean(0)
        k = np.sqrt(((B - cb) ** 2).sum() / ((A - ca) ** 2).sum())
        scale, off = scale * k, (off - ca) * k + cb
    d, _ = cKDTree(sub * scale + off).query(dst)
    return scale, off, float(np.median(d)), float(np.percentile(d, 99))


def vertex_normals(P, I):
    """Comme smoothAcrossSeams (anim3d.ts) : somme des normales des facettes (pondérées par l'aire) par position,
    les sommets doublés aux coutures de la texture recevant la même normale."""
    _, gid = np.unique(np.round(P, 7), axis=0, return_inverse=True)
    gid = gid.reshape(-1)
    fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    n = np.zeros((gid.max() + 1, 3))
    for k in range(3):
        np.add.at(n, gid[I[:, k]], fn)
    n = n[gid]
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def _closest_on_tri(p, a, b, c):
    """Point le plus proche de p sur les triangles abc (vectorisé) : coordonnées barycentriques."""
    ab, ac, ap = b - a, c - a, p - a
    d1, d2 = (ab * ap).sum(-1), (ac * ap).sum(-1)
    bp = p - b
    d3, d4 = (ab * bp).sum(-1), (ac * bp).sum(-1)
    cp = p - c
    d5, d6 = (ab * cp).sum(-1), (ac * cp).sum(-1)
    va, vb, vc = d3 * d6 - d5 * d4, d5 * d2 - d1 * d6, d1 * d4 - d3 * d2
    den = np.where(np.abs(va + vb + vc) < 1e-20, 1e-20, va + vb + vc)
    v, w = vb / den, vc / den
    bary = np.stack([1 - v - w, v, w], -1)
    # cas des sommets et des arêtes (Ericson, Real-Time Collision Detection 5.1.5)
    def edge(t, i, j):
        r = np.zeros_like(bary); r[..., i] = 1 - t; r[..., j] = t; return r
    def put(m, val):
        bary[m] = val[m]
    sa = (d1 <= 0) & (d2 <= 0); sb = (d3 >= 0) & (d4 <= d3); sc = (d6 >= 0) & (d5 <= d6)
    e_ab = (vc <= 0) & (d1 >= 0) & (d3 <= 0)
    e_ac = (vb <= 0) & (d2 >= 0) & (d6 <= 0)
    e_bc = (va <= 0) & ((d4 - d3) >= 0) & ((d5 - d6) >= 0)
    with np.errstate(divide='ignore', invalid='ignore'):
        put(e_bc, edge(np.nan_to_num((d4 - d3) / ((d4 - d3) + (d5 - d6))), 1, 2))
        put(e_ac, edge(np.nan_to_num(d2 / (d2 - d6)), 0, 2))
        put(e_ab, edge(np.nan_to_num(d1 / (d1 - d3)), 0, 1))
    put(sc, edge(np.ones_like(d1), 0, 2)); put(sb, edge(np.ones_like(d1), 0, 1)); put(sa, edge(np.zeros_like(d1), 0, 1))
    q = bary[..., 0:1] * a + bary[..., 1:2] * b + bary[..., 2:3] * c
    return bary, q


def transfer_weights(Ph, Nh, Pr, Ir, Jr, Wr, k=16):
    """Poids du squelette pour chaque sommet de la forme fine : ceux du point le plus proche sur la figurine animée,
    en évitant les facettes tournées dans l'autre sens (bras collé au corps : le bras ne doit pas prendre les poids du torse)."""
    fr = np.cross(Pr[Ir[:, 1]] - Pr[Ir[:, 0]], Pr[Ir[:, 2]] - Pr[Ir[:, 0]])
    fr /= np.maximum(np.linalg.norm(fr, axis=1, keepdims=True), 1e-12)
    cen = Pr[Ir].mean(1)
    _, cand = cKDTree(cen).query(Ph, k=k)  # (n, k)
    a, b, c = Pr[Ir[cand, 0]], Pr[Ir[cand, 1]], Pr[Ir[cand, 2]]
    p = np.repeat(Ph[:, None, :], k, 1)
    bary, q = _closest_on_tri(p, a, b, c)
    d = np.linalg.norm(q - p, axis=-1)
    facing = (fr[cand] * Nh[:, None, :]).sum(-1)
    score = d + np.where(facing < 0, 0.05, 0.0)  # 5 cm de pénalité pour une facette à l'envers
    best = score.argmin(1)
    rows = np.arange(len(Ph))
    tri, bw = Ir[cand[rows, best]], bary[rows, best]  # (n,3), (n,3)
    nb = int(Jr.max()) + 1
    acc = np.zeros((len(Ph), nb))
    for corner in range(3):
        vj, vw = Jr[tri[:, corner]], Wr[tri[:, corner]]
        for s in range(4):
            np.add.at(acc, (rows, vj[:, s]), vw[:, s] * bw[:, corner])
    J = np.argsort(-acc, 1)[:, :4]
    W = np.take_along_axis(acc, J, 1)
    W /= np.maximum(W.sum(1, keepdims=True), 1e-12)
    return J.astype(np.uint8), W, float(np.median(d[rows, best])), float(d[rows, best].max())


def raster(U, I, S, attrs):
    """Dessine les facettes dans l'espace de la texture (S×S) : pour chaque texel couvert, la facette et ses barycentriques.
    attrs : liste de tableaux par sommet (n, c) interpolés. Retour : liste d'images (S, S, c), masque, facette par texel."""
    uv = U * S - 0.5  # centre des texels
    t = uv[I]  # (T,3,2)
    x0 = np.ceil(t[..., 0].min(1)).astype(np.int64); x1 = np.floor(t[..., 0].max(1)).astype(np.int64)
    y0 = np.ceil(t[..., 1].min(1)).astype(np.int64); y1 = np.floor(t[..., 1].max(1)).astype(np.int64)
    bw, bh = np.maximum(x1 - x0 + 1, 0), np.maximum(y1 - y0 + 1, 0)
    face = np.full((S, S), -1, np.int64); bar = np.zeros((S, S, 3))
    keys = bw * 4096 + bh
    for key in np.unique(keys):
        w, h = key // 4096, key % 4096
        if w == 0 or h == 0: continue
        sel = np.nonzero(keys == key)[0]
        for chunk in np.array_split(sel, max(1, len(sel) * w * h // 2_000_000 + 1)):
            gx, gy = np.meshgrid(np.arange(w), np.arange(h), indexing='xy')
            px = x0[chunk, None] + gx.reshape(1, -1); py = y0[chunk, None] + gy.reshape(1, -1)
            a, b, c = t[chunk, 0][:, None], t[chunk, 1][:, None], t[chunk, 2][:, None]
            v0, v1 = b - a, c - a
            den = v0[..., 0] * v1[..., 1] - v1[..., 0] * v0[..., 1]
            den = np.where(np.abs(den) < 1e-12, 1e-12, den)
            dx, dy = px - a[..., 0], py - a[..., 1]
            l1 = (dx * v1[..., 1] - v1[..., 0] * dy) / den
            l2 = (v0[..., 0] * dy - dx * v0[..., 1]) / den
            l0 = 1 - l1 - l2
            ok = (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6) & (px >= 0) & (px < S) & (py >= 0) & (py < S)
            fi = np.broadcast_to(chunk[:, None], ok.shape)[ok]
            X, Y = px[ok], py[ok]
            face[Y, X] = fi
            bar[Y, X] = np.stack([l0[ok], l1[ok], l2[ok]], -1)
    m = face >= 0
    out = []
    for A in attrs:
        img = np.zeros((S, S, A.shape[1]))
        f = face[m]
        img[m] = (bar[m][:, :, None] * A[I[f]]).sum(1)
        out.append(img)
    return out, m, face


def dilate(img, mask, steps=8):
    """Étend les bords des îlots de texture dans les vides (évite les liserés quand la texture est réduite)."""
    img, mask = img.copy(), mask.copy()
    for _ in range(steps):
        acc = np.zeros_like(img); n = np.zeros(mask.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            sm = np.roll(np.roll(mask, dy, 0), dx, 1); si = np.roll(np.roll(img, dy, 0), dx, 1)
            acc += si * sm[..., None]; n += sm
        new = (~mask) & (n > 0)
        img[new] = acc[new] / n[new][:, None]; mask = mask | new
    return img, mask


def bake_normals(Ph, Uh, Ih, Po, Uo, Io, No, S):
    """Carte de relief en repère de surface, comme la lit three.js sans tangentes (repère cotangent : gradients de u et v).
    Les deux maillages partagent la même mise à plat (la forme fine vient de l'original par simplification) :
    pas besoin de lancer des rayons, il suffit de dessiner les deux dans l'espace de la texture."""
    (nh,), mo, _ = raster(Uo, Io, S, [No])
    Nl = vertex_normals(Ph, Ih)
    # gradients de u et v sur chaque facette de la forme fine
    e1, e2 = Ph[Ih[:, 1]] - Ph[Ih[:, 0]], Ph[Ih[:, 2]] - Ph[Ih[:, 0]]
    t1, t2 = Uh[Ih[:, 1]] - Uh[Ih[:, 0]], Uh[Ih[:, 2]] - Uh[Ih[:, 0]]
    fn = np.cross(e1, e2)
    # G·e1 = du1, G·e2 = du2, G dans le plan : G = (du1 (e2×n) + du2 (n×e1)) / |n|²   (n = e1×e2)
    nn = np.maximum((fn * fn).sum(1, keepdims=True), 1e-30)
    Gu = (t1[:, 0:1] * np.cross(e2, fn) + t2[:, 0:1] * np.cross(fn, e1)) / nn
    Gv = (t1[:, 1:2] * np.cross(e2, fn) + t2[:, 1:2] * np.cross(fn, e1)) / nn
    (nl,), ml, face = raster(Uh, Ih, S, [Nl])
    m = ml & mo
    f = face[m]
    N = nl[m]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    T, B = Gu[f], Gv[f]
    T -= N * (T * N).sum(1, keepdims=True); B -= N * (B * N).sum(1, keepdims=True)
    sc = 1 / np.sqrt(np.maximum(np.maximum((T * T).sum(1), (B * B).sum(1)), 1e-30))[:, None]
    T, B = T * sc, B * sc
    n = nh[m]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    M = np.stack([T, B, N], -1)  # colonnes T, B, N
    x = np.linalg.solve(M + np.eye(3) * 1e-9, n[..., None])[..., 0]
    x[(n * N).sum(1) < 0.2] = (0, 0, 1)  # normale trop éloignée (pli, recouvrement) : on garde la forme
    x[:, 2] = np.maximum(x[:, 2], 0.05)
    x /= np.linalg.norm(x, axis=1, keepdims=True)
    img = np.zeros((S, S, 3)); img[..., 2] = 1
    img[m] = x
    img, _ = dilate(img, m.copy())
    return np.round((img * 0.5 + 0.5) * 255).clip(0, 255).astype(np.uint8), float(m.mean())

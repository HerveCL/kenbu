// Allures du cheval (Hervé, 26/12/2026 : marche et galop « très bizarres » ; ceux de Meshy glissaient sur la pointe des sabots, sans plier les genoux).
// Trot et petit galop écrits d'après les allures connues du cheval (ordre des posers, pli des genoux et des jarrets, balancier de l'encolure), puis posés
// sur le squelette de chaque cheval : un sabot posé reste à plat au sol et recule exactement de ce que le corps avance.
//   node tools/objets/allures.mjs            réécrit « walk » (trot) et « galop » dans src/assets/figurines-anim/cheval-*.json
// À relancer après bake-anim.py ou hd.py. Angles en radians autour de l'axe gauche-droite : + = vers l'arrière ; longueurs du cheval (1,43 de haut).
import * as THREE from 'three'; import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const DIR = 'src/assets/figurines-anim', N = 32, PI2 = Math.PI * 2, X = new THREE.Vector3(1, 0, 0);
const net = n => n.replace(/_\d+$/, '').replace(/[^A-Za-z0-9]/g, '');

/** Courbe lisse qui passe par des points [moment, valeur] ; `tour` : elle se referme sur elle-même. */
function courbe(pts, tour = true) {
  const P = tour ? [...pts.slice(-2).map(([t, v]) => [t - 1, v]), ...pts, ...pts.slice(0, 2).map(([t, v]) => [t + 1, v])] : [pts[0], ...pts, pts.at(-1)];
  const pente = i => { const [a, b, c] = [P[i - 1], P[i], P[i + 1]]; if (!a || !c) return 0; const g = (b[1] - a[1]) / (b[0] - a[0] || 1), d = (c[1] - b[1]) / (c[0] - b[0] || 1); return g * d <= 0 ? 0 : 2 * g * d / (g + d); }; // sans dépassement
  return t => { if (tour) t = ((t % 1) + 1) % 1; let i = 1; while (i < P.length - 2 && t > P[i + 1][0]) i++; const [a, b] = [P[i], P[i + 1]], h = b[0] - a[0] || 1, u = Math.min(1, Math.max(0, (t - a[0]) / h)), u2 = u * u, u3 = u2 * u;
    return a[1] * (2 * u3 - 3 * u2 + 1) + pente(i) * h * (u3 - 2 * u2 + u) + b[1] * (3 * u2 - 2 * u3) + pente(i + 1) * h * (u3 - u2); };
}
const onde = (a, t0, n = 1) => t => a * Math.cos(PI2 * n * (t - t0));

/** Une patte pendant une foulée : moments de 0 à 1 dans l'appui (`pose`), puis de 0 à 1 en l'air (`air`). */
const AVANT = {
  sabot: { pose: [[0, 0], [0.72, 0], [1, 0.75]], air: [[0.25, 1.55], [0.5, 1.75], [0.75, 0.75], [0.93, -0.08]] },
  paturon: { pose: [[0, -0.15], [0.45, -0.42], [0.8, -0.05], [1, 0.45]], air: [[0.25, 1.15], [0.5, 1.35], [0.75, 0.5], [0.93, -0.1]] },
  pli: { pose: [[0, 0], [0.8, 0], [1, 0.12]], air: [[0.4, 1], [0.8, 0.12], [0.95, 0]] },
};
const ARRIERE = {
  sabot: { pose: [[0, 0], [0.72, 0], [1, 0.8]], air: [[0.25, 1.45], [0.5, 1.05], [0.75, 0.25], [0.93, -0.08]] },
  paturon: { pose: [[0, -0.1], [0.45, -0.38], [0.8, 0], [1, 0.5]], air: [[0.25, 1.05], [0.5, 0.7], [0.75, 0.1], [0.93, -0.12]] },
  pli: { pose: [[0, 0.1], [0.45, 0.14], [1, -0.18]], air: [[0.4, 1], [0.8, 0.35], [0.95, 0.14]] },
};
export const ALLURES = {
  // Trot : les pattes en diagonale se posent ensemble, un court temps en l'air entre deux posers.
  walk: { temps: 2, duree: 0.68, foulee: 1.6, appui: 0.4, poser: { rearL: 0, frontR: 0.01, rearR: 0.5, frontL: 0.51 }, pli: { front: 1.45, rear: -0.95 }, leve: { front: 0.2, rear: 0.14 }, centre: { front: 0.01, rear: 0.02 }, omoplate: 0.3,
    haut: t => -0.045 + onde(0.022, 0.46, 2)(t), assiette: onde(0.012, 0.2, 2), bassin: t => 0, dos: t => 0, roulis: onde(0.035, 0.2), cou: t => 0.03 + onde(0.022, 0.25, 2)(t), queue: 0.02, onde: 0.05 },
  // Petit galop à droite : postérieur gauche, postérieur droit, antérieur gauche, antérieur droit, puis un temps en l'air, pattes ramassées.
  galop: { temps: 1, duree: 0.62, foulee: 2.5, appui: 0.3, poser: { rearL: 0, rearR: 0.12, frontL: 0.24, frontR: 0.4 }, pli: { front: 1.75, rear: -1.25 }, leve: { front: 0.3, rear: 0.22 }, centre: { front: 0.02, rear: 0.05 }, omoplate: 0.42,
    haut: t => -0.05 + onde(0.045, 0.86)(t), assiette: onde(0.06, 0.52), bassin: onde(0.13, 0.42), dos: onde(-0.05, 0.42), roulis: onde(0.02, 0.1), cou: t => 0.16 + onde(0.1, 0.62)(t), queue: 0.3, onde: 0.09 },
};

function squelette(d) {
  const root = new THREE.Group(), os = {}, bones = d.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.r); return (os[net(b.n)] = o); });
  d.bones.forEach((b, i) => (b.p >= 0 ? bones[b.p] : root).add(bones[i])); root.updateMatrixWorld(true); return { root, os, bones };
}
const plan = v => new THREE.Vector2(v.z, v.y); // de profil : avant, haut
/** Tourner de `a` vers l'arrière, vu de profil. */
const tourne = (v, a) => new THREE.Vector2(v.x * Math.cos(a) + v.y * Math.sin(a), v.y * Math.cos(a) - v.x * Math.sin(a));
const angle = (de, vers) => { const a = Math.atan2(de.y, de.x) - Math.atan2(vers.y, vers.x); return Math.atan2(Math.sin(a), Math.cos(a)); };

/** Les `n` derniers os qui mènent à `o`, du plus haut au plus bas. */
const lignee = (o, n) => { const l = []; for (; o?.isBone && l.length < n; o = o.parent) l.unshift(o); return l; };

/** Images d'une allure sur le squelette `d` : rotation de chaque os et place du corps. */
export function allure(d, A) {
  const { root, os, bones } = squelette(d), P = o => o.getWorldPosition(new THREE.Vector3()), repos = os.root.position.clone(), pattes = {};
  for (const bout of ['front', 'rear']) for (const c of ['L', 'R']) {
    const chaine = lignee(os[bout + 'Toe' + c], 6); // épaule ou hanche, coude ou grasset, genou ou jarret, boulet, couronne, bout du sabot (les noms du milieu changent d'un cheval à l'autre)
    if (net(chaine[0].name) !== bout + 'Upr' + c) throw new Error('patte inconnue : ' + chaine.map(o => o.name));
    const p = chaine.map(o => plan(P(o))), F = bout === 'front' ? AVANT : ARRIERE, b = A.appui, dans = k => courbe([...F[k].pose.map(([t, v]) => [t * b, v]), ...F[k].air.map(([t, v]) => [b + t * (1 - b), v])]);
    pattes[bout + c] = { chaine, seg: p.slice(1).map((q, i) => q.clone().sub(p[i])), z0: p[5].x, sabot: dans('sabot'), paturon: dans('paturon'), pli: dans('pli'), bout, c };
  }
  // au repos, les pattes d'une même paire ne sont ni à la même place ni pliées pareil : même milieu et même pli de départ pour les deux
  for (const bout of ['front', 'rear']) { const [g, d2] = [pattes[bout + 'L'], pattes[bout + 'R']], plie = q => angle(q.seg[1], q.seg[2]), z = (g.z0 + d2.z0) / 2, m = (plie(g) + plie(d2)) / 2; for (const q of [g, d2]) { q.z0 = z; q.ecart = m - plie(q); } }
  const dos = lignee(os.chest, 9).filter(o => o !== os.root).slice(1, 3), cou = lignee(os.head, 9).filter(o => /^neck/.test(o.name)).slice(0, 3), queue = bones.filter(o => /^tail/.test(o.name)).map(o => lignee(o, 9)).sort((a, b) => b.length - a.length)[0].filter(o => /^tail/.test(o.name));
  // hauteur des bouts de sabot au repos : la même pour les quatre, sinon une patte plus courte resterait en l'air
  const sol = Object.values(pattes).map(q => plan(P(q.chaine[5])).y).reduce((a, b) => a + b) / 4;
  const boulet = (q, f) => { // place du boulet : posé, le bout du sabot tient au sol ; en l'air, un arc entre les deux appuis
    const b = A.appui, L = A.foulee, posé = x => { const T = new THREE.Vector2(q.z0 + A.centre[q.bout] + L * b / 2 - L * x, sol); return T.sub(tourne(q.seg[4], q.sabot(x))).sub(tourne(q.seg[3], q.paturon(x))); };
    if (f <= b) return posé(f);
    const u = (f - b) / (1 - b), e = 0.01, a = posé(b), z = posé(0), va = a.clone().sub(posé(b - e)).multiplyScalar((1 - b) / e), vz = posé(e).sub(z).multiplyScalar((1 - b) / e), u2 = u * u, u3 = u2 * u;
    const r = a.multiplyScalar(2 * u3 - 3 * u2 + 1).add(va.multiplyScalar((u3 - 2 * u2 + u) * 0.8)).add(z.multiplyScalar(3 * u2 - 2 * u3)).add(vz.multiplyScalar((u3 - u2) * 0.8));
    r.y += A.leve[q.bout] * Math.sin(Math.PI * Math.pow(u, 0.85)) ** 2; return r;
  };
  const monde = (o, a) => { o.quaternion.copy(o.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromAxisAngle(X, a))); o.updateMatrixWorld(true); };
  const images = [], E = new THREE.Euler();
  for (let i = 0; i <= N; i++) {
    const t = i % N / N, pose = (o, x, y = 0, z = 0) => o.quaternion.setFromEuler(E.set(x, y, z));
    bones.forEach((o, j) => o.quaternion.fromArray(d.bones[j].r));
    const a = A.assiette(t), pivot = new THREE.Vector3(0, repos.y, 0.1), v = repos.clone().sub(pivot).applyAxisAngle(X, a); os.root.position.copy(pivot).add(v); os.root.position.y += A.haut(t);
    pose(os.root, a); pose(os.hips, A.bassin(t), 0, A.roulis(t)); pose(dos[0], -A.bassin(t) + A.dos(t), 0, -A.roulis(t)); pose(dos[1], -A.dos(t));
    const c = A.cou(t) - a; cou.forEach((o, k) => pose(o, c * [0.5, 0.3, 0.2][k])); pose(os.head, -c * 0.75);
    queue.forEach((o, k) => pose(o, (k ? 0.12 : 1) * A.queue + A.onde * Math.cos(PI2 * (t * A.temps - k * 0.13)), 0, A.onde * 0.6 * Math.cos(PI2 * (t - k * 0.12))));
    root.updateMatrixWorld(true);
    for (const [nom, q] of Object.entries(pattes)) {
      const f = ((t - A.poser[nom]) % 1 + 1) % 1, B = boulet(q, f), pli = A.pli[q.bout] * q.pli(f) + q.ecart, [s1, s2, s3] = q.seg;
      if (q.bout === 'front') monde(os['clavicle' + q.c], a - A.omoplate * (B.x - q.z0) / 0.4);
      const H = plan(P(q.chaine[0])), w = s2.clone().add(tourne(s3, pli)), D = B.clone().sub(H), l1 = s1.length(), l2 = w.length(), dd = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, D.length()));
      const g = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd)))), C = tourne(D.clone().normalize(), q.bout === 'front' ? g : -g).multiplyScalar(l1); // coude en arrière, grasset en avant
      const a1 = angle(s1, C), a2 = angle(w, D.clone().multiplyScalar(dd / D.length()).sub(C));
      [a1, a2, a2 + pli, q.paturon(f), q.sabot(f)].forEach((x, k) => monde(q.chaine[k], x)); if (process.env.BAVARD && D.length() > l1 + l2) console.log(nom, 't', t.toFixed(2), 'f', f.toFixed(2), 'trop loin de', (D.length() - l1 - l2).toFixed(3));
    }
    images.push({ q: bones.map(o => o.quaternion.clone()), p: os.root.position.clone() });
  }
  return images;
}
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
export function clip(d, nom, A) {
  const im = allure(d, A), tr = [{ b: d.bones.findIndex(b => b.n === 'root'), k: 't', v: b64(Float32Array.from(im.flatMap(x => x.p.toArray()))) }];
  d.bones.forEach((_, j) => { let p = null; tr.push({ b: j, k: 'r', v: b64(Int16Array.from(im.flatMap(x => { const q = x.q[j]; if (p && p.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); p = q; return q.toArray().map(v => Math.round(v * 32767)); }))) }); });
  return { name: nom, d: A.duree, n: N + 1, foulee: A.foulee, tr };
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) for (const f of readdirSync(DIR).filter(f => /^cheval-.*\.json$/.test(f))) {
  const d = JSON.parse(readFileSync(`${DIR}/${f}`)); d.clips.walk = clip(d, 'trot', ALLURES.walk); d.clips.galop = clip(d, 'petit galop', ALLURES.galop); writeFileSync(`${DIR}/${f}`, JSON.stringify(d)); console.log(f, 'trot et petit galop');
}

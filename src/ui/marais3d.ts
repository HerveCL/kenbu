/* Kenbu – marais du plateau (Hervé, 23/12/2026 : contours de l'eau plus naturels) : la rive et le fond en mailles fines, vase peinte qui se fond dans
   l'herbe et fonce en se mouillant ; l'eau s'éclaircit et devient transparente vers le bord au lieu de s'arrêter net. Même eau vivante que l'arène. */
import * as THREE from 'three';
import * as E from './estampe3d';
import { eauVivante } from './eau3d';
import { WATER_Y } from './hexmath';

export interface MaraisIn { vase: THREE.Texture; vagues: THREE.Texture; soleil?: THREE.Vector3; fond?: THREE.Color; /** teinte de la vase selon la saison */ ton?: readonly [number, number, number] }
const PAS = 0.055, ECH = 3.1;
const doux = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function maraisPlateau(centres: { x: number; z: number }[], info: (x: number, z: number) => { h: number; marsh: number; mount: number }, bruit: (x: number, z: number, k?: number) => number, o: MaraisIn) {
  const R = 1.6, x0 = Math.min(...centres.map(c => c.x)) - R, z0 = Math.min(...centres.map(c => c.z)) - R;
  const nx = Math.ceil((Math.max(...centres.map(c => c.x)) + R - x0) / PAS) + 1, nz = Math.ceil((Math.max(...centres.map(c => c.z)) + R - z0) / PAS) + 1;
  const H = new Float32Array(nx * nz).fill(9), V = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * PAS, z = z0 + j * PAS;
    if (!centres.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < R * R)) continue;
    const f = info(x, z), n = j * nx + i; H[n] = f.h; V[n] = doux(0.04, 0.5, f.marsh + (bruit(x * 2.3, z * 2.3, 121) - 0.5) * 0.4 * (1 - f.marsh)) * (1 - doux(0.25, 0.6, f.mount)); }
  const at = (i: number, j: number) => H[Math.min(nz - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))];
  /** Mailles où `garde` est vrai pour au moins un coin ; `som` écrit un sommet. */
  const mailler = (garde: (n: number) => boolean, som: (n: number, x: number, z: number, i: number, j: number) => void) => {
    const num = new Int32Array(nx * nz).fill(-1), I: number[] = []; let nb = 0;
    const s = (n: number) => { if (num[n] < 0) { const i = n % nx, j = Math.floor(n / nx); som(n, x0 + i * PAS, z0 + j * PAS, i, j); num[n] = nb++; } return num[n]; };
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; if (H[a] > 5 || H[b] > 5 || H[c] > 5 || H[d] > 5) continue;
      if (garde(a) || garde(b) || garde(c) || garde(d)) I.push(s(a), s(c), s(b), s(b), s(c), s(d)); }
    return I;
  };
  const group = new THREE.Group(); group.name = 'marais';
  { // rive et fond : vase peinte, plus sombre une fois mouillée
    const P: number[] = [], U: number[] = [], C: number[] = [], N: number[] = [], t = o.ton || [1, 1, 1];
    const I = mailler(n => V[n] > 0, (n, x, z, i, j) => { const gx = (at(i + 1, j) - at(i - 1, j)) / (2 * PAS), gz = (at(i, j + 1) - at(i, j - 1)) / (2 * PAS), l = Math.sqrt(gx * gx + 1 + gz * gz);
      const k = (1.5 - 0.62 * doux(0.055, 0.004, H[n] - WATER_Y)) * (0.88 + bruit(x * 1.9, z * 1.9, 122) * 0.24);
      P.push(x, H[n] + 0.004, z); U.push(x / ECH, z / ECH); N.push(-gx / l, 1 / l, -gz / l); C.push(t[0] * k, t[1] * k, t[2] * k, V[n]); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ map: o.vase, vertexColors: true, transparent: true, depthWrite: false, gradientMap: E.toonRamp(), polygonOffset: true, polygonOffsetFactor: -2 }));
    m.name = 'rive'; m.receiveShadow = true; m.renderOrder = -2; group.add(m);
  }
  { // eau : plan non tourné (z du monde = −y), couché par eauVivante
    const P: number[] = [], C: number[] = [], F: number[] = [], peu = new THREE.Color(0x8a8f78), creux = new THREE.Color(0x687062), c = new THREE.Color();
    const I = mailler(n => H[n] < WATER_Y, (n, x, z) => { const p = WATER_Y - H[n], f = doux(0.0, 0.085, p + (bruit(x * 1.3, z * 1.3, 123) - 0.5) * 0.03);
      c.copy(peu).lerp(creux, f); P.push(x, -z, 0); C.push(c.r, c.g, c.b, 0.88 * (0.42 * doux(-0.001, 0.007, p) + 0.58 * doux(0.004, 0.06, p))); F.push(0.55 * f); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aEau', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aProf', new THREE.Float32BufferAttribute(F, 1));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setIndex(I);
    const w = eauVivante(g, WATER_Y, 'A', o.vagues, o.soleil, o.fond); w.renderOrder = -1; group.add(w);
  }
  return group;
}

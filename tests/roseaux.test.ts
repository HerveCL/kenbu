// Roseaux dessinés par le code (choix A d'Hervé, 24/12/2026) : têtes arrondies, hauteurs variées, tiges cassées, balancement au vent, poids léger.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import * as E from '../src/ui/estampe3d';

const touffes = Array.from({ length: 120 }, (_, i) => E.reed(0, 0, 0, 1, 900 + i));
const haut = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!.max.y; };
const CATTAIL = new THREE.Color(E.INK.cattail);
/** Sommets d'une tête brune (même teinte, plus ou moins claire). */
const brun = (g: THREE.BufferGeometry) => { const c = g.attributes.color, l: number[] = [];
  for (let i = 0; i < c.count; i++) if (Math.abs(c.getY(i) / c.getX(i) - CATTAIL.g / CATTAIL.r) < 1e-3 && Math.abs(c.getZ(i) / c.getX(i) - CATTAIL.b / CATTAIL.r) < 1e-3) l.push(i); return l; };

describe('roseaux', () => {
  it('restent légers : moins de 700 facettes par touffe en moyenne (6 000 pour une touffe Meshy)', () => {
    const n = touffes.map(g => g.attributes.position.count / 3);
    expect(Math.max(...n)).toBeLessThan(900); expect(n.reduce((a, b) => a + b) / n.length).toBeLessThan(700);
  });
  it('ont des hauteurs variées, sans couleur ni forme invalide', () => {
    const h = touffes.map(haut); expect(Math.max(...h) / Math.min(...h)).toBeGreaterThan(1.7);
    touffes.forEach(g => { for (const k of ['position', 'normal', 'color', 'vent']) expect([...g.attributes[k].array as Float32Array].every(Number.isFinite), k).toBe(true); });
  });
  it('ont des têtes arrondies sur une partie des touffes, pas toutes', () => {
    const avec = touffes.filter(g => brun(g).length); expect(avec.length).toBeGreaterThan(40); expect(avec.length).toBeLessThan(90);
    const g = avec[0], ny = brun(g).map(i => g.attributes.normal.getY(i)); // normales de biais aux bouts : ni cylindre ni dessus plat
    expect(ny.some(v => v > 0.3 && v < 0.95)).toBe(true);
  });
  it('se balancent au vent, le pied immobile ; le reste du décor réuni avec eux ne bouge pas', () => {
    const g = touffes[0], p = g.attributes.position, v = g.attributes.vent;
    for (let i = 0; i < p.count; i++) if (p.getY(i) <= 0) expect(v.getX(i)).toBe(0);
    expect(Math.max(...v.array as Float32Array)).toBeGreaterThan(0.01);
    const n = E.lilyPad(0, 0, 0, 1, 3), f = E.fusion([n, g.clone()]), k = n.attributes.position.count;
    for (let i = 0; i < k; i++) expect(f.attributes.vent.getX(i)).toBe(0);
    expect(f.attributes.vent.count).toBe(k + p.count);
  });
  it('le vent se branche sur la matière et sur l\'ombre portée', () => {
    const m = E.planteEncre(touffes[0]);
    for (const mat of [m.material as THREE.Material, m.customDepthMaterial!]) {
      const sh = { uniforms: {} as Record<string, unknown>, vertexShader: 'void main() {\n#include <common>\n#include <begin_vertex>\n}', fragmentShader: '#include <common>\n#include <color_fragment>' };
      mat.onBeforeCompile(sh as never, null as never); expect(sh.uniforms.uVent).toBe(E.WIND.uTime); expect(sh.vertexShader).toContain('* vent;'); }
  });
});

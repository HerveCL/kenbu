import { describe, it, expect } from 'vitest';
import { bindZoomPan, orbitDir, clampOrbit, ORBIT_MAX, TILT_MIN, TILT_MAX } from '../src/ui/zoomPan';

// Pincement à deux doigts et glisser (demande d'Hervé le 19/12/2026), sans navigateur : événements simulés.
function setup() {
  const el = new EventTarget() as unknown as HTMLElement;
  const log = { zoom: 1, pans: 0, zooms: 0, yaw: 0, tilt: 0 };
  const st = bindZoomPan(el, {
    zoomed: () => log.zoom > 1.01,
    zoomAt: (_x, _y, f) => { log.zoom = Math.max(1, Math.min(2.4, log.zoom * f)); log.zooms++; },
    panBy: () => { log.pans++; },
    orbit: (a, b) => { log.yaw += a; log.tilt += b; },
  });
  const send = (type: string, id: number, x: number, y: number, kind = 'touch', buttons = 1, button = 0) => {
    const e = new Event(type) as Event & Record<string, unknown>;
    Object.assign(e, { pointerId: id, clientX: x, clientY: y, pointerType: kind, buttons, button });
    el.dispatchEvent(e);
  };
  const wheel = (deltaY: number, ctrlKey = false) => {
    const e = new Event('wheel', { cancelable: true }) as Event & Record<string, unknown>;
    Object.assign(e, { deltaY, ctrlKey, shiftKey: false, clientX: 100, clientY: 100 }); el.dispatchEvent(e);
  };
  return { log, st, send, wheel };
}

describe('zoom à deux doigts et glisser', () => {
  it('écarter deux doigts rapproche la vue, les resserrer revient en arrière', () => {
    const { log, st, send } = setup();
    send('pointerdown', 1, 100, 200); send('pointerdown', 2, 200, 200);
    send('pointermove', 2, 260, 200); send('pointermove', 1, 40, 200); // écart 100 → 220
    expect(log.zoom).toBeGreaterThan(2);
    send('pointermove', 2, 160, 200); send('pointermove', 1, 140, 200); // écart 20 : retour à la vue d'ensemble
    expect(log.zoom).toBe(1);
    send('pointerup', 1, 140, 200); send('pointerup', 2, 160, 200);
    expect(st.dragged).toBe(true); // un pincement n'est pas un toucher
  });
  it('un toucher court reste un toucher, même zoomé', () => {
    const { log, st, send } = setup(); log.zoom = 2;
    send('pointerdown', 1, 100, 100); send('pointermove', 1, 103, 102); send('pointerup', 1, 103, 102);
    expect(st.dragged).toBe(false); expect(log.pans).toBe(0);
  });
  it('glisser un doigt déplace la vue zoomée, pas la vue d\'ensemble', () => {
    const { log, st, send } = setup();
    send('pointerdown', 1, 100, 100); send('pointermove', 1, 160, 100); send('pointerup', 1, 160, 100);
    expect(log.pans).toBe(0); expect(st.dragged).toBe(false);
    log.zoom = 2;
    send('pointerdown', 1, 100, 100); send('pointermove', 1, 160, 100); send('pointermove', 1, 200, 100); send('pointerup', 1, 200, 100);
    expect(log.pans).toBe(2); expect(st.dragged).toBe(true);
  });
  it('la souris sans bouton appuyé ne déplace rien', () => {
    const { log, send } = setup(); log.zoom = 2;
    send('pointerdown', 1, 100, 100, 'mouse'); send('pointermove', 1, 160, 100, 'mouse', 0); send('pointermove', 1, 220, 100, 'mouse', 1);
    expect(log.pans).toBe(0);
  });
});

// Caméra qu'on tourne et qu'on incline (essai demandé par Hervé le 21/12/2026)
describe('tourner et incliner la caméra', () => {
  it('clic droit + glisser tourne la caméra, sans déplacer la vue ni compter comme un clic', () => {
    const { log, st, send } = setup();
    send('pointerdown', 1, 100, 100, 'mouse', 2, 2); send('pointermove', 1, 160, 100, 'mouse', 2); send('pointerup', 1, 160, 100, 'mouse', 0, 2);
    expect(log.yaw).toBeLessThan(-0.3); expect(log.pans).toBe(0); // sens inversé à la demande d'Hervé (21/12/2026) expect(st.dragged).toBe(false);
  });
  it('Ctrl + molette incline la caméra au lieu de zoomer', () => {
    const { log, wheel } = setup();
    wheel(-100, true); expect(log.tilt).toBeGreaterThan(0); expect(log.zooms).toBe(0);
    wheel(-100); expect(log.zooms).toBe(1);
  });
  it('tourner deux doigts tourne la caméra', () => {
    const { log, send } = setup();
    send('pointerdown', 1, 100, 200); send('pointerdown', 2, 200, 200);
    send('pointermove', 2, 195, 230); // les doigts tournent d'environ 17°
    expect(Math.abs(log.yaw)).toBeGreaterThan(0.2);
  });
  it('rotation et inclinaison restent dans leurs limites (pins plats posés face à la caméra)', () => {
    const dir = { x: 0, y: Math.sin(50 * Math.PI / 180), z: Math.cos(50 * Math.PI / 180) };
    const c = clampOrbit(dir, 3, 3);
    expect(c.yaw).toBeCloseTo(ORBIT_MAX); expect(50 * Math.PI / 180 + c.tilt).toBeCloseTo(TILT_MAX);
    const d = clampOrbit(dir, -3, -3);
    expect(d.yaw).toBeCloseTo(-ORBIT_MAX); expect(50 * Math.PI / 180 + d.tilt).toBeCloseTo(TILT_MIN);
    const o = orbitDir(dir, 0, 0); expect(o.x).toBeCloseTo(0); expect(o.y).toBeCloseTo(dir.y); expect(o.z).toBeCloseTo(dir.z);
    const r = orbitDir(dir, 0.5, 0); expect(Math.hypot(r.x, r.y, r.z)).toBeCloseTo(1); expect(r.y).toBeCloseTo(dir.y); expect(Math.abs(r.x)).toBeGreaterThan(0.2);
  });
});

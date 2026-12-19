import { describe, it, expect } from 'vitest';
import { bindZoomPan } from '../src/ui/zoomPan';

// Pincement à deux doigts et glisser (demande d'Hervé le 19/12/2026), sans navigateur : événements simulés.
function setup() {
  const el = new EventTarget() as unknown as HTMLElement;
  const log = { zoom: 1, pans: 0, zooms: 0 };
  const st = bindZoomPan(el, {
    zoomed: () => log.zoom > 1.01,
    zoomAt: (_x, _y, f) => { log.zoom = Math.max(1, Math.min(2.4, log.zoom * f)); log.zooms++; },
    panBy: () => { log.pans++; },
  });
  const send = (type: string, id: number, x: number, y: number, kind = 'touch', buttons = 1) => {
    const e = new Event(type) as Event & Record<string, unknown>;
    Object.assign(e, { pointerId: id, clientX: x, clientY: y, pointerType: kind, buttons, button: 0 });
    el.dispatchEvent(e);
  };
  return { log, st, send };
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

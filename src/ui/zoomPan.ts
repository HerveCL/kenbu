/** Zoom et déplacement de la vue, communs au plateau et à l'arène en relief :
 *  molette (PC), pincement à deux doigts (écran tactile, demande d'Hervé le 19/12/2026), glisser d'un doigt ou de la souris quand la vue est zoomée.
 *  Un toucher court reste un clic ; un glisser ou un pincement n'en est pas un (`dragged`). */
import { incliner, tourner, zoomer } from './commandes';

export interface ZoomPanView {
  zoomed(): boolean;
  /** Zoom vers un point de l'écran (facteur > 1 = rapprocher). */
  zoomAt(clientX: number, clientY: number, factor: number): void;
  /** Déplace la vue pour que le sol sous (x0, y0) passe sous (x1, y1). */
  panBy(x0: number, y0: number, x1: number, y1: number): void;
  /** Tourne autour du centre de la vue (dYaw, radians) et change l'inclinaison (dTilt, radians, > 0 = plus haute). */
  orbit?(dYaw: number, dTilt: number): void;
}

/** Caméra qu'on tourne et qu'on incline (essai demandé par Hervé le 21/12/2026) : clic droit + glisser, Q / E, Ctrl + molette,
 *  rotation à deux doigts sur un écran tactile. Rotation limitée : certains pins sont plats, posés face à la caméra. */
export const ORBIT_MAX = 35 * Math.PI / 180;
export const TILT_MIN = 30 * Math.PI / 180, TILT_MAX = 80 * Math.PI / 180;
/** Sur le plateau, la caméra descend plus bas et le regard se relève en même temps, jusqu'à l'horizon (Hervé, 23/12/2026). */
export const TILT_BAS = 15 * Math.PI / 180, REGARD_HAUT = 7 * Math.PI / 180;
export const regard = (elevation: number) => REGARD_HAUT * Math.max(0, Math.min(1, (TILT_MIN - elevation) / (TILT_MIN - TILT_BAS)));
export const ORBIT_KEY = 15 * Math.PI / 180;

/** Direction caméra (du centre vers la caméra) tournée de `yaw` autour de la verticale et relevée de `tilt` (bornée). */
export function orbitDir(dir: { x: number; y: number; z: number }, yaw: number, tilt: number, min = TILT_MIN) {
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1, h = Math.atan2(dir.z, dir.x) - yaw, e0 = Math.asin(dir.y / len);
  const e = Math.max(min, Math.min(TILT_MAX, e0 + tilt));
  return { x: Math.cos(e) * Math.cos(h), y: Math.sin(e), z: Math.cos(e) * Math.sin(h) };
}
/** Bornes de la rotation et de l'inclinaison ajoutées, pour une direction de départ donnée. */
export function clampOrbit(dir: { y: number }, yaw: number, tilt: number, min = TILT_MIN) {
  const e0 = Math.asin(Math.max(-1, Math.min(1, dir.y)));
  return { yaw: Math.max(-ORBIT_MAX, Math.min(ORBIT_MAX, yaw)), tilt: Math.max(min - e0, Math.min(TILT_MAX - e0, tilt)) };
}

export const DRAG_PX = 7;

export function bindZoomPan(c: HTMLElement, v: ZoomPanView) {
  const st = { dragged: false };
  const pts = new Map<number, { x: number; y: number }>();
  let start: { x: number; y: number } | null = null, moved = false, pinch: { d: number; a: number; x: number; y: number } | null = null;
  let turn: { id: number; x: number; y: number } | null = null; // clic droit (ou du milieu) maintenu : on tourne la caméra
  const two = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  c.addEventListener('wheel', e => {
    e.preventDefault();
    if ((e.ctrlKey || e.shiftKey) && v.orbit) v.orbit(0, incliner(-e.deltaY * 0.0012)); // Ctrl + molette : inclinaison
    else v.zoomAt(e.clientX, e.clientY, Math.exp(zoomer(-e.deltaY * 0.0015)));
  }, { passive: false });
  c.addEventListener('contextmenu', e => { if (v.orbit) e.preventDefault(); });
  c.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) {
      if ((e.button === 2 || e.button === 1) && v.orbit) { turn = { id: e.pointerId, x: e.clientX, y: e.clientY }; (c as Partial<HTMLElement>).setPointerCapture?.(e.pointerId); }
      return;
    }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { start = { x: e.clientX, y: e.clientY }; moved = false; st.dragged = false; }
    if (pts.size === 2) { pinch = two(); moved = true; }
  });
  c.addEventListener('pointermove', e => {
    if (turn && e.pointerId === turn.id) {
      if (!(e.buttons & 6)) { turn = null; return; }
      v.orbit?.(tourner((turn.x - e.clientX) * 0.006), incliner((e.clientY - turn.y) * 0.004)); turn.x = e.clientX; turn.y = e.clientY; return;
    }
    const p = pts.get(e.pointerId); if (!p) return;
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) { pts.delete(e.pointerId); return; }
    const x0 = p.x, y0 = p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size >= 2) { // pincement : l'écart des doigts zoome, leur milieu déplace la vue
      const n = two();
      if (pinch && pinch.d > 0 && n.d > 0) {
        v.zoomAt(n.x, n.y, n.d / pinch.d); if (v.zoomed()) v.panBy(pinch.x, pinch.y, n.x, n.y);
        let da = n.a - pinch.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
        if (v.orbit && Math.abs(da) < 0.5) v.orbit(-da, 0); // tourner les deux doigts tourne la caméra
      }
      pinch = n; return;
    }
    if (!v.zoomed()) return;
    if (!moved && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < DRAG_PX) return;
    moved = true; v.panBy(x0, y0, e.clientX, e.clientY);
  });
  const up = (e: PointerEvent) => {
    if (turn && e.pointerId === turn.id) { turn = null; return; }
    if (!pts.delete(e.pointerId)) return;
    if (pts.size < 2) pinch = null;
    if (!pts.size) { st.dragged = moved; moved = false; start = null; }
  };
  c.addEventListener('pointerup', up);
  c.addEventListener('pointercancel', up);
  return st;
}

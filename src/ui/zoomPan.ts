/** Zoom et déplacement de la vue, communs au plateau et à l'arène en relief :
 *  molette (PC), pincement à deux doigts (téléphone, demande d'Hervé le 19/12/2026), glisser d'un doigt ou de la souris quand la vue est zoomée.
 *  Un toucher court reste un clic ; un glisser ou un pincement n'en est pas un (`dragged`). */
export interface ZoomPanView {
  zoomed(): boolean;
  /** Zoom vers un point de l'écran (facteur > 1 = rapprocher). */
  zoomAt(clientX: number, clientY: number, factor: number): void;
  /** Déplace la vue pour que le sol sous (x0, y0) passe sous (x1, y1). */
  panBy(x0: number, y0: number, x1: number, y1: number): void;
}

export const DRAG_PX = 7;

export function bindZoomPan(c: HTMLElement, v: ZoomPanView) {
  const st = { dragged: false };
  const pts = new Map<number, { x: number; y: number }>();
  let start: { x: number; y: number } | null = null, moved = false, pinch: { d: number; x: number; y: number } | null = null;
  const two = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  c.addEventListener('wheel', e => { e.preventDefault(); v.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  c.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { start = { x: e.clientX, y: e.clientY }; moved = false; st.dragged = false; }
    if (pts.size === 2) { pinch = two(); moved = true; }
  });
  c.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) { pts.delete(e.pointerId); return; }
    const x0 = p.x, y0 = p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size >= 2) { // pincement : l'écart des doigts zoome, leur milieu déplace la vue
      const n = two();
      if (pinch && pinch.d > 0 && n.d > 0) { v.zoomAt(n.x, n.y, n.d / pinch.d); if (v.zoomed()) v.panBy(pinch.x, pinch.y, n.x, n.y); }
      pinch = n; return;
    }
    if (!v.zoomed()) return;
    if (!moved && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < DRAG_PX) return;
    moved = true; v.panBy(x0, y0, e.clientX, e.clientY);
  });
  const up = (e: PointerEvent) => {
    if (!pts.delete(e.pointerId)) return;
    if (pts.size < 2) pinch = null;
    if (!pts.size) { st.dragged = moved; moved = false; start = null; }
  };
  c.addEventListener('pointerup', up);
  c.addEventListener('pointercancel', up);
  return st;
}

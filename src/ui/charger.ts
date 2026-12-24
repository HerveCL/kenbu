/* Kenbu – fichiers des figurines : une coupure du réseau ne doit pas laisser les pions sans figurine (Hervé, 24/12/2026 : les anciens
   pions en bois revenaient). Chaque fichier est redemandé jusqu'à ce qu'il arrive, de moins en moins souvent. */
const ATTENTES = [500, 1000, 2000, 5000, 15000];
const dormir = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** Recommence `essai` tant qu'il échoue. */
export async function insister<T>(essai: () => Promise<T>, attendre: (ms: number) => Promise<void> = dormir): Promise<T> {
  for (let n = 0; ; n++) {
    try { return await essai(); } catch (e) { if (!n) console.warn('figurines : fichier redemandé', e); await attendre(ATTENTES[Math.min(n, ATTENTES.length - 1)]); }
  }
}

/** Poids des fichiers de figurines (vite.config.ts), pour l'écran de chargement : part reçue du total, en octets. */
declare const __POIDS__: Record<string, number> | undefined;
const POIDS = typeof __POIDS__ === 'undefined' ? {} : __POIDS__, recus = new Map<string, number>();
const poids = (nom: string) => POIDS[nom] || 1e5;
/** « figurines-anim/roi-hishi.json » : dossier et nom, comme dans vite.config.ts. */
export const nomFichier = (f: string) => f.split('/').slice(-2).join('/');
/** Annonce un fichier attendu. */
export const attendu = (nom: string) => { if (!recus.has(nom)) recus.set(nom, 0); };
/** Note la part reçue d'un fichier, de 0 à 1. */
export const recu = (nom: string, part = 1) => { recus.set(nom, Math.min(1, part)); };
/** Part reçue de tous les fichiers annoncés (0 si aucun). */
export function avancement() { let a = 0, b = 0; recus.forEach((r, n) => { a += r * poids(n); b += poids(n); }); return b ? a / b : 0; }

/** Fichier JSON redemandé jusqu'à ce qu'il arrive ; avec `nom`, sa réception compte au fil de l'eau dans `avancement`. */
export const jsonDe = <T>(url: string, nom?: string) => insister(async () => {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' : ' + r.status);
  if (!nom || !r.body) return await r.json() as T;
  let n = 0; const compte = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({ transform(m, c) { n += m.length; recu(nom, n / poids(nom)); c.enqueue(m); } });
  const d = await new Response(r.body.pipeThrough(compte)).json() as T; recu(nom); return d;
});

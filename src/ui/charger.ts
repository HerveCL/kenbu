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
export const jsonDe = <T>(url: string) => insister(async () => { const r = await fetch(url); if (!r.ok) throw new Error(url + ' : ' + r.status); return await r.json() as T; });

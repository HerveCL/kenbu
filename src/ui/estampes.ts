/* Kenbu – images des coups décisifs, gardées pour la chronique (Hervé, 26/12/2026). Trop lourdes pour la sauvegarde du jeu : elles vont dans une petite
 * base du navigateur, sous « campagne/année/étape ». Sans elle (navigation privée, disque plein), la chronique montre une gravure à la place : rien ne bloque. */
const BASE = 'kenbu.chronique', TABLE = 'images';
export const L = 840, H = 512;
/** Papier de l'estampe : ramené au blanc, il laisse voir celui du rouleau. */
const PAPIER = [229, 217, 190];

let base: Promise<IDBDatabase> | null = null;
const ouvrir = () => base ||= new Promise<IDBDatabase>((oui, non) => {
  const r = indexedDB.open(BASE, 1); r.onupgradeneeded = () => r.result.createObjectStore(TABLE); r.onsuccess = () => oui(r.result); r.onerror = r.onblocked = () => non(r.error);
}).catch(e => { base = null; throw e; });
const table = async (mode: IDBTransactionMode) => (await ouvrir()).transaction(TABLE, mode).objectStore(TABLE);
const fini = <T>(r: IDBRequest<T>) => new Promise<T>((oui, non) => { r.onsuccess = () => oui(r.result); r.onerror = () => non(r.error); });

/** Copie l'estampe affichée, réduite et recadrée au milieu. À appeler juste après le dessin. */
export function copier(toile: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = L; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true })!, k = Math.min(toile.width / L, toile.height / H), w = L * k, h = H * k;
  x.imageSmoothingQuality = 'high'; x.drawImage(toile, (toile.width - w) / 2, (toile.height - h) / 2, w, h, 0, 0, L, H); return c;
}
/** Images pas encore écrites : sur une machine chargée, le rouleau peut s'ouvrir avant (27/12/2026). */
const enCours = new Map<string, Promise<void>>();
export function garder(cle: string, c: HTMLCanvasElement): Promise<void> {
  const p = ecrire(cle, c, enCours.get(cle)).finally(() => { if (enCours.get(cle) === p) enCours.delete(cle); }); enCours.set(cle, p); return p;
}
async function ecrire(cle: string, c: HTMLCanvasElement, avant?: Promise<void>): Promise<void> {
  try {
    await avant; // deux coups dans la même bataille : le dernier reste
    const x = c.getContext('2d')!, i = x.getImageData(0, 0, L, H), d = i.data, t = PAPIER.map(p => Uint8ClampedArray.from({ length: 256 }, (_, v) => v / p * 1.03 * 255));
    for (let k = 0; k < d.length; k += 4) { d[k] = t[0][d[k]]; d[k + 1] = t[1][d[k + 1]]; d[k + 2] = t[2][d[k + 2]]; } x.putImageData(i, 0, 0);
    const b = await new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', 0.85)); if (b) await fini((await table('readwrite')).put(b, cle));
  } catch (e) { console.warn('image de la chronique non gardée', e); }
}
export async function lire(cle: string): Promise<Blob | null> { try { await enCours.get(cle); return await fini((await table('readonly')).get(cle)) || null; } catch { return null; } }
/** Efface les images des campagnes finies ou effacées ; `vivantes` : celles qu'on peut encore reprendre. */
export async function menage(vivantes: number[]): Promise<void> {
  try { const t = await table('readwrite'), l = await fini(t.getAllKeys()); l.forEach(k => { if (!vivantes.some(v => String(k).startsWith(v + '/'))) t.delete(k); }); } catch { /* rien à effacer */ }
}

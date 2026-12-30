/* Kenbu – distances calculées vite (Hervé, 30/12/2026 : saccades à l'ouverture du plateau). Le sol compte plus de cent mille points, chacun mesuré
   à toutes les cases et à toutes les courbes : `Math.hypot`, très lent, y prenait à lui seul la moitié du temps. Mêmes valeurs, sans three.js. */
export const longueur = (x: number, y: number) => Math.sqrt(x * x + y * y);

/** Distance d'un point à une ligne brisée, 99 au plus ; les morceaux sont préparés une fois. */
export function distanceLigne(l: readonly (readonly [number, number])[]) {
  const n = Math.max(0, l.length - 1), S = new Float64Array(n * 5);
  for (let i = 0; i < n; i++) { const [ax, az] = l[i], ux = l[i + 1][0] - ax, uz = l[i + 1][1] - az; S.set([ax, az, ux, uz, ux * ux + uz * uz], i * 5); }
  return (x: number, z: number) => {
    let m = 99 * 99;
    for (let k = 0; k < S.length; k += 5) {
      const dx = x - S[k], dz = z - S[k + 1], ux = S[k + 2], uz = S[k + 3]; let t = (dx * ux + dz * uz) / S[k + 4]; t = t > 0 ? (t < 1 ? t : 1) : 0;
      const ex = dx - ux * t, ez = dz - uz * t, d = ex * ex + ez * ez; if (d < m) m = d;
    }
    return Math.sqrt(m);
  };
}

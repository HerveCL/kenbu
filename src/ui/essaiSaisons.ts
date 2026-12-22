/** Panneau d'essai des saisons et des décors détaillés (Hervé, 22/12/2026) : changer de saison, comparer avec les décors actuels, mesurer la
 *  fluidité sur son PC. Absent du jeu publié : seulement avec ?essai=saisons, ou dans une version construite avec VITE_ESSAI=saisons. */
import { SAISONS, SAISON_NOM, saisonOn, decorFin, setSaison, type Saison } from './saisons';
import { avis, mesurer, type Vue } from './essaiHeures';
import type { TerrainKey } from '../engine/board';

interface Acces { vue(): (Vue & { objets?: string }) | null; /** Terrain de l'arène affichée, null hors de l'arène. */ terrain(): TerrainKey | null; arene(t: TerrainKey): boolean }
const ARENES: [TerrainKey, string][] = [['plaine', 'Plaine'], ['bambou', 'Bambous'], ['colline', 'Colline'], ['riziere', 'Marais']];
const attendre = (ms: number) => new Promise(r => setTimeout(r, ms));

export function panneauSaisons(acces: Acces) {
  const css = document.createElement('style');
  css.textContent = `#essaiS{position:fixed;left:14px;top:112px;z-index:7;width:190px;padding:12px;background:#1d2023e6;color:#e3d9c0;font:15px/1.35 "Faustina",serif}
#essaiS h2{font:700 15px "Faustina",serif;margin:10px 0 6px;color:#e3d9c0}#essaiS .g{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#essaiS button{min-height:36px;margin:0;padding:0 6px;border:0;border-radius:3px;background:#ffffff14;color:#e3d9c0;font:700 15px "Faustina",serif;cursor:pointer}
#essaiS button:hover{background:#ffffff26}#essaiS button[aria-pressed=true]{background:#e3d9c0;color:#1d2023}#essaiS button:disabled{opacity:.5;cursor:default}#essaiS .m{width:100%;margin-top:12px}#essaiS p{margin:8px 0 0}`;
  const el = document.createElement('div'); el.id = 'essaiS';
  el.innerHTML = `<button data-r0 aria-expanded="true" style="width:100%">Réduire</button><div data-c><h2>Arène</h2><div class="g">${ARENES.map(([k, n]) => `<button data-a="${k}">${n}</button>`).join('')}</div>
<h2>Saison</h2><div class="g">${SAISONS.map(s => `<button data-s="${s}">${SAISON_NOM[s]}</button>`).join('')}</div>
<h2>Décors</h2><div class="g"><button data-d="0">Actuels</button><button data-d="1">Détaillés</button></div>
<button class="m" data-m>Mesurer la fluidité</button><div data-r aria-live="polite"></div></div>`;
  document.head.appendChild(css); document.body.appendChild(el);
  const res = el.querySelector('[data-r]') as HTMLElement; let terrain: TerrainKey = 'plaine';
  const dire = (...t: string[]) => res.replaceChildren(...t.map(x => { const p = document.createElement('p'); p.textContent = x; return p; }));
  const marquer = () => {
    // le bouton suit l'arène vraiment affichée : après un combat venu du plateau, il restait sur le dernier terrain cliqué (Hervé, 22/12/2026)
    const vu = acces.terrain(); if (vu) terrain = vu;
    el.querySelectorAll<HTMLElement>('[data-s]').forEach(b => b.setAttribute('aria-pressed', String(decorFin() && b.dataset.s === saisonOn())));
    el.querySelectorAll<HTMLElement>('[data-d]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.d === '1') === decorFin())));
    el.querySelectorAll<HTMLElement>('[data-a]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.a === vu)));
  };
  /** Depuis l'accueil : clan au hasard et placement automatique, pour arriver directement dans l'arène. */
  const lancer = async () => {
    for (const id of ['aNew', 'tSkip', 'randClan', 'toPlace', 'autoPlace', 'start']) {
      for (let i = 0; i < 20; i++) { const b = document.getElementById(id) as HTMLButtonElement | null; if (b && !b.disabled && b.offsetParent) { b.click(); break; } if (id === 'aNew' || id === 'tSkip') break; await attendre(100); }
    }
    for (let i = 0; i < 100 && !acces.arene(terrain); i++) await attendre(100);
    dire(); marquer(); return acces.terrain() !== null;
  };
  const ouvrir = async () => { const ok = acces.arene(terrain) || await lancer(); if (ok) dire(); else dire('Commence une partie et place tes pions : l’arène s’ouvrira ici.'); marquer(); return ok; };
  /** Attend que tous les décors soient posés avant de mesurer. */
  const pret = async () => { for (let i = 0; i < 100; i++) { await attendre(150); const v = acces.vue(); if (v && v.objets === 'ok') { await attendre(400); return v; } } return null; };
  marquer(); setInterval(marquer, 300);
  el.addEventListener('click', async e => {
    const b = (e.target as HTMLElement).closest('button'); if (!b) return; b.blur();
    if (b.dataset.r0 !== undefined) { const c = el.querySelector('[data-c]') as HTMLElement; c.hidden = !c.hidden; b.textContent = c.hidden ? 'Essai des saisons' : 'Réduire'; b.setAttribute('aria-expanded', String(!c.hidden)); return; }
    if (b.dataset.a) { terrain = b.dataset.a as TerrainKey; ouvrir(); return; }
    if (b.dataset.s) { setSaison(b.dataset.s as Saison, true); ouvrir(); return; }
    if (b.dataset.d) { setSaison(b.dataset.d === '1' ? saisonOn() : 'ete', b.dataset.d === '1'); ouvrir(); return; }
    const s0 = saisonOn(), f0 = decorFin(), bs = [...el.querySelectorAll('button')], out: string[] = [];
    bs.forEach(x => { x.disabled = true; });
    try {
      for (const f of [false, true]) {
        const nom = f ? 'Détaillés' : 'Actuels'; setSaison(f ? s0 : 'ete', f); if (!await ouvrir()) return;
        dire(...out, `Mesure en cours : décors ${nom.toLowerCase()}…`); const v = await pret(); if (!v) { out.push(nom + ' : décors pas prêts à temps, recommence.'); continue; }
        const m = await mesurer(v, 'jour', 3000); out.push(`${nom} : ${m.ips} images/s, ${m.ms.toFixed(1).replace('.', ',')} ms, ${avis(m.ms)}`);
      }
      setSaison(s0, f0); await ouvrir(); dire(...out);
    } finally { setSaison(s0, f0); bs.forEach(x => { x.disabled = false; }); marquer(); }
  });
}

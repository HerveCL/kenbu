/** Atelier des décors (demande d'Hervé, 23/12/2026) : voir chaque terrain, dans toutes les saisons, à toutes les heures et avec tous les lieux
 *  autour, sur le vrai plateau et dans les vraies arènes. Module d'administrateur : F9 l'ouvre et le ferme, rien dans le jeu ne l'annonce.
 *  Second onglet : les coups décisifs de l'arène, un par un ou à la suite (demande d'Hervé, 26/12/2026 ; essaiCoups.ts).
 *  Troisième onglet : les figurines, deux hommes et leurs aspects (demande d'Hervé, 27/12/2026 ; essaiFigurines.ts).
 *  À retirer de la version Steam : construire avec VITE_ATELIER=non. La partie et les réglages enregistrés ne sont jamais touchés (`main.ts`). */
import './essaiDecors.css';
import { HEURES, HEURE_NOM, heureOn, setHeure, type Heure } from './heures';
import { SAISONS, SAISON_NOM, saisonOn, setSaison, type Saison } from './saisons';
import { FONDS, fondOn, setFond, type Fond } from './lieux';
import { QUALITES, essayerQualite, qualiteOn, type Qualite } from './qualite';
import { avis, mesurer, type Vue } from './essaiHeures';
import { COUPS, ESSAIS, type Essai } from './essaiCoups';
import { ASPECTS, setAspect, type Aspect } from './aspectFig';
import { CAMPS, duoDepart, echanger, TROUPES, type Duo } from './essaiFigurines';
import type { TerrainKey, UnitType } from '../engine/board';

export interface Lieu { id: string; nom: string; /** arène de ce terrain ; sinon le plateau */ arene?: TerrainKey; /** pays : terrain qui domine sur le plateau et autour */ domine?: TerrainKey }
export const LIEUX: Lieu[] = [
  { id: 'p-plaine', nom: 'Plaine', domine: 'plaine' }, { id: 'p-bambou', nom: 'Forêt', domine: 'bambou' }, { id: 'p-colline', nom: 'Montagne', domine: 'colline' }, { id: 'p-riziere', nom: 'Marais', domine: 'riziere' },
  { id: 'a-plaine', nom: 'Plaine', arene: 'plaine' }, { id: 'a-bambou', nom: 'Forêt', arene: 'bambou' }, { id: 'a-colline', nom: 'Colline', arene: 'colline' }, { id: 'a-riziere', nom: 'Marais', arene: 'riziere' },
];
/** Suite du défilement : chaque lieu dans les quatre saisons, puis le lieu suivant. */
export function suivant(lieu: string, saison: Saison): [string, Saison] {
  const s = SAISONS.indexOf(saison) + 1, l = LIEUX.findIndex(x => x.id === lieu);
  return s < SAISONS.length ? [lieu, SAISONS[s]] : [LIEUX[(l + 1) % LIEUX.length].id, SAISONS[0]];
}

type Camera = Vue & { objets?: string; orbit(yaw: number, tilt: number): void; overview(): void; ouvrir?(): void; figurines?: string; enScene?(): boolean; redessiner(): void; zoomAt(x: number, y: number, k: number): void };
export interface Acces { /** prépare une partie sur ce lieu, sans la dessiner */ montrer(l: Lieu, seed: number, clan: string): void; dessiner(l: Lieu): void; vue(): Camera | null; quitter(): void; /** pose les deux hommes d'un coup décisif dans l'arène de ce lieu */ poserCoup(l: Lieu, e: Essai): void; /** joue la scène posée ; faux : elle ne peut pas se jouer */ jouerCoup(e: Essai): boolean; /** deux hommes face à face ; `refaire` : appelé quand leur combat est fini */ poserDuo(l: Lieu, d: Duo, refaire: () => void): void; /** première bataille guidée, comme pour un nouveau joueur ; `question` : depuis la page qui la propose */ guide(question: boolean): void; /** toutes les notes « usages », même pas encore rencontrées */ usages(): void }
const attendre = (ms: number) => new Promise(r => setTimeout(r, ms));

export function atelierDecors(acces: Acces) {
  let lieu = LIEUX[0], seed = 42, clan = 'Mitsuboshi', basse = false, tour = 0, defile = false, coups = false, figs = false, essai = ESSAIS[0]; const duo = duoDepart();
  const el = document.createElement('div'); el.id = 'atelier'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Atelier des décors');
  const choix = (t: string, k: string, l: [string, string][]) => `${t ? `<h2>${t}</h2>` : ''}<div class="g" role="group" aria-label="${t || 'Aspect'}">${l.map(([v, n]) => `<button data-${k}="${v}">${n}</button>`).join('')}</div>`;
  const nom = (x: Lieu): [string, string] => [x.id, x.nom];
  el.innerHTML = `<div class="tete"><div class="g" role="group" aria-label="Que veux-tu voir ?"><button data-page="decors">Décors</button><button data-page="coups">Coups décisifs</button><button data-page="figs">Figurines</button></div><button class="lien" data-fait="reduire" aria-expanded="true">Réduire</button></div><div data-corps>
<div data-seul="coups">${COUPS.map(c => choix(c.titre, 'coup', c.essais.map(e => [e.id, e.nom]))).join('')}</div>
<div data-seul="figs">${CAMPS.map(({ camp, titre }) => choix(titre, 'type' + camp, TROUPES) + choix('', 'aspect' + camp, (Object.keys(ASPECTS) as Aspect[]).map(a => [a, ASPECTS[a].nom]))).join('')}</div>
<div data-seul="decors"><h2>Première bataille guidée, notes sur les samouraïs</h2><div class="g"><button class="lien" data-fait="guide">Lancer la bataille</button><button class="lien" data-fait="question">Depuis la question</button><button class="lien" data-fait="usages">Notes</button></div>
</div><div data-seul="decors figs">${choix('Plateau', 'lieu', LIEUX.filter(x => !x.arene).map(nom))}</div>${choix('Arène', 'lieu', LIEUX.filter(x => x.arene).map(nom))}
${choix('Saison', 'saison', SAISONS.map(s => [s, SAISON_NOM[s]]))}${choix('Heure', 'heure', HEURES.map(h => [h, HEURE_NOM[h]]))}${choix('Qualité', 'qualite', QUALITES.map(q => [q.v, q.t]))}
<div data-seul="decors">${choix('Lieu autour du plateau', 'fond', FONDS.map(f => [f.id, f.nom]))}<p class="note" data-note>Pas encore de lieu autour des arènes.</p></div>
${choix('Adversaire', 'clan', ['Mitsuboshi', 'Kurogane', 'Yukishiro', 'Shiranami', 'Akagiri', 'Homura'].map(c => [c, c]))}
<div data-seul="decors">${choix('Caméra', 'cam', [['haut', 'Habituelle'], ['bas', 'Au plus bas']])}
</div><div class="gestes"><button class="lien" data-fait="tirage" data-seul="decors">Autre tirage</button><button class="lien" data-fait="defile" data-seul="decors">Tout faire défiler</button><button class="lien" data-fait="ouverture" data-seul="decors">Revoir l'ouverture</button><button class="lien" data-fait="cacher" data-seul="decors">Image seule</button><button class="lien" data-fait="mesure" data-seul="decors">Mesurer la fluidité</button><button class="lien" data-fait="echanger" data-seul="figs">Échanger les aspects</button><button class="lien" data-fait="reposer" data-seul="figs">Reposer les hommes</button><button class="lien" data-fait="suite" data-seul="coups">Toutes à la suite</button><button class="lien" data-fait="quitter">Quitter l'atelier</button></div>
<p data-dit role="status"></p></div>`;
  document.body.appendChild(el);
  const $ = (s: string) => el.querySelector(s) as HTMLElement, dire = (t: string) => { $('[data-dit]').textContent = t; };
  const marquer = () => {
    const on: Record<string, string> = { lieu: lieu.id, saison: saisonOn(), heure: heureOn(), qualite: qualiteOn(), fond: fondOn(), clan, cam: basse ? 'bas' : 'haut', page: coups ? 'coups' : figs ? 'figs' : 'decors', coup: essai.id, type0: duo[0].type, type1: duo[1].type, aspect0: duo[0].aspect, aspect1: duo[1].aspect };
    el.querySelectorAll<HTMLElement>('[data-seul]').forEach(x => { x.hidden = !x.dataset.seul!.split(' ').includes(on.page); });
    for (const k in on) el.querySelectorAll<HTMLButtonElement>(`[data-${k}]`).forEach(b => { b.setAttribute('aria-pressed', String(b.dataset[k] === on[k])); if (k === 'fond') b.disabled = !!lieu.arene; });
    el.classList.toggle('figs', figs); $('[data-note]').hidden = !lieu.arene; $('[data-fait=ouverture]').hidden = coups || figs || !!lieu.arene || fondOn() === 'aucun';
    $('[data-fait=defile]').textContent = defile ? 'Arrêter le défilement' : 'Tout faire défiler';
  };
  /** Attend que l'image demandée soit complète ; null si une autre a été demandée entre-temps. */
  const pret = async () => { const n = tour; for (let i = 0; i < 400; i++) { await attendre(100); if (n !== tour) return null; const v = acces.vue(); if (v && v.objets === 'ok' && (!(coups || figs) || v.figurines === 'ok')) return v; } return null; };
  const cadrer = (v: Camera) => { v.overview(); if (basse && !coups && !figs) v.orbit(0, -2); if (figs) { const c = innerWidth / 2; v.zoomAt(c - 170 / 0.7, innerHeight * 0.46, 1.7); } };
  // zoom de 1,7 autour d'un point pris à gauche : les deux hommes se retrouvent au milieu de la place libre, à droite du panneau
  const habiller = (mes = true) => { duo.forEach((h, i) => setAspect(i as 0 | 1, mes ? h.aspect : 'actuel')); acces.vue()?.redessiner(); };
  const montrer = async () => {
    const n = ++tour, s = saisonOn(), h = heureOn(), f = fondOn(); acces.montrer(lieu, seed, clan); setSaison(s); setHeure(h); setFond(f); if (coups) acces.poserCoup(lieu, essai); else if (figs) acces.poserDuo(lieu, duo, () => { if (figs) void montrer(); }); else acces.dessiner(lieu); // une nouvelle partie tire sa saison et son heure : on garde celles de l'atelier
    marquer(); dire('Préparation du décor…');
    const v = await pret(); if (n !== tour) return false; if (v) cadrer(v); dire(v ? (coups ? 'Choisis un coup : il se joue aussitôt.' : figs ? 'Molette : zoom. Tu joues celui de gauche.' : '') : 'Le décor tarde à venir, recommence.'); return !!v;
  };
  const arreter = () => { if (defile) { defile = false; marquer(); } };
  const defiler = async () => {
    defile = true; marquer();
    while (defile) {
      await attendre(5000); if (!defile) return;
      const [l, s] = suivant(lieu.id, saisonOn()); lieu = LIEUX.find(x => x.id === l)!; setSaison(s); if (!await montrer()) arreter();
    }
  };
  /** Pose les deux hommes et joue la scène ; faux si elle n'a pas pu se jouer, ou si autre chose a été demandé entre-temps. */
  const jouer = async (e: Essai) => {
    essai = e; if (!await montrer()) return false;
    const n = tour; await attendre(700); if (n !== tour) return false; // le temps de voir les deux hommes face à face
    if (!acces.jouerCoup(e)) { dire('La scène ne se joue pas : ton ordinateur demande moins de mouvements, ou ce coup n’a pas sa figurine.'); return false; }
    while (n === tour && acces.vue()?.enScene?.()) await attendre(100);
    return n === tour;
  };
  /** Toutes les scènes l'une après l'autre ; Échap arrête, un clic passe à la suivante. */
  const enchainer = async () => {
    defile = true; for (const e of ESSAIS) { if (!await jouer(e) || !defile) break; await attendre(900); if (!defile) break; }
    defile = false; marquer();
  };
  const echap = (e: KeyboardEvent) => { if (e.key !== 'Escape' || !defile || !coups) return; defile = false; if (!acces.vue()?.enScene?.()) { tour++; e.preventDefault(); e.stopImmediatePropagation(); marquer(); dire('Arrêté.'); } };
  window.addEventListener('keydown', echap, true);
  const nu = (oui: boolean) => { document.body.classList.toggle('atelier-nu', oui); };
  const reduire = () => { const c = $('[data-corps]'), b = $('[data-fait=reduire]'); c.hidden = !c.hidden; b.textContent = c.hidden ? 'Déplier' : 'Réduire'; b.setAttribute('aria-expanded', String(!c.hidden)); };
  // image seule : un clic ou une touche ramène l'interface, sans rien faire d'autre dans le jeu
  const revenir = (e: Event) => { if (!document.body.classList.contains('atelier-nu') || (e as KeyboardEvent).key === 'F9') return; e.preventDefault(); e.stopPropagation(); if (e.type !== 'pointerdown') nu(false); };
  const EV = ['pointerdown', 'click', 'keydown'] as const; EV.forEach(n => window.addEventListener(n, revenir, true));
  const fermer = () => { tour++; habiller(false); essayerQualite(null); defile = false; nu(false); EV.forEach(n => window.removeEventListener(n, revenir, true)); window.removeEventListener('keydown', echap, true); el.remove(); };
  el.addEventListener('click', async e => {
    const b = (e.target as HTMLElement).closest('button'); if (!b) return; b.blur(); // Espace doit rester « Vue d'ensemble »
    const d = b.dataset; if (d.fait !== 'defile' && d.fait !== 'reduire' && d.fait !== 'cacher' && !d.heure && !d.qualite) arreter();
    if (d.page) { if (d.page !== (coups ? 'coups' : figs ? 'figs' : 'decors')) { const avant = figs; coups = d.page === 'coups'; figs = d.page === 'figs'; if (figs !== avant) habiller(figs); if ((coups || figs) && !lieu.arene) lieu = LIEUX.find(x => x.arene === lieu.domine)!; void montrer(); } }
    else if (d.coup) void jouer(ESSAIS.find(x => x.id === d.coup)!);
    else if (d.fait === 'suite') { dire('Un clic passe au suivant, Échap arrête.'); void enchainer(); }
    else if (d.type0 || d.type1) { duo[d.type0 ? 0 : 1].type = (d.type0 || d.type1) as UnitType; void montrer(); }
    else if (d.aspect0 || d.aspect1) { duo[d.aspect0 ? 0 : 1].aspect = (d.aspect0 || d.aspect1) as Aspect; habiller(); marquer(); }
    else if (d.fait === 'echanger') { echanger(duo); habiller(); marquer(); }
    else if (d.fait === 'reposer') void montrer();
    else if (d.lieu) { lieu = LIEUX.find(x => x.id === d.lieu)!; void montrer(); }
    else if (d.saison) { setSaison(d.saison as Saison); void montrer(); }
    else if (d.heure) { setHeure(d.heure as Heure); marquer(); }
    else if (d.qualite) { essayerQualite(d.qualite as Qualite); marquer(); }
    else if (d.fond) { setFond(d.fond as Fond); void montrer(); }
    else if (d.clan) { clan = d.clan; void montrer(); }
    else if (d.cam) { basse = d.cam === 'bas'; marquer(); const v = acces.vue(); if (v) cadrer(v); }
    else if (d.fait === 'reduire') reduire();
    else if (d.fait === 'tirage') { seed = 1 + Math.floor(Math.random() * 99999); void montrer(); }
    else if (d.fait === 'defile') { if (defile) arreter(); else void defiler(); }
    else if (d.fait === 'ouverture') { basse = false; marquer(); acces.vue()?.ouvrir?.(); }
    else if (d.fait === 'cacher') nu(true);
    else if (d.fait === 'quitter') acces.quitter();
    else if (d.fait === 'guide' || d.fait === 'question') acces.guide(d.fait === 'question');
    else if (d.fait === 'usages') acces.usages();
    else if (d.fait === 'mesure') {
      const bs = [...el.querySelectorAll('button')], n = tour; bs.forEach(x => { x.disabled = true; }); const q = qualiteOn(); dire('Mesure en cours…');
      try { const v = await pret(); if (v && n === tour) { // les deux modes à la suite, sur la même image
        const l: string[] = []; for (const x of QUALITES) { dire(`Mesure en cours : ${x.t}…`); essayerQualite(x.v); const m = await mesurer(v, heureOn(), 3000); l.push(`${x.t} : ${m.ips} images/s, ${m.ms.toFixed(1).replace('.', ',')} ms, ${avis(m.ms)}`); }
        dire(l.join('\n')); } else dire('Le décor tarde à venir, recommence.'); }
      finally { if (el.isConnected) essayerQualite(q); bs.forEach(x => { x.disabled = false; }); marquer(); }
    }
  });
  void montrer();
  return { fermer };
}

/** Atelier des décors (demande d'Hervé, 23/12/2026) : voir chaque terrain, dans toutes les saisons, à toutes les heures et avec tous les lieux
 *  autour, sur le vrai plateau et dans les vraies arènes. Module d'administrateur : F9 l'ouvre et le ferme, rien dans le jeu ne l'annonce.
 *  Deuxième onglet : les coups décisifs de l'arène, un par un ou à la suite (demande d'Hervé, 26/12/2026 ; essaiCoups.ts). Troisième : ce qui se joue.
 *  Petit panneau (choix A d'Hervé, 30/12/2026) : une ligne par réglage, ‹ › passe au suivant, sa valeur déplie tous les choix, un seul déplié à la fois.
 *  Un nouveau réglage = une ligne dans `reglages` ; ce qui sert rarement va dans « Plus… » ; ce qui quitte l'atelier pour jouer, dans « Jouer ».
 *  À retirer de la version Steam : construire avec VITE_ATELIER=non. La partie et les réglages enregistrés ne sont jamais touchés (`main.ts`). */
import type { Bande } from '../engine/embuscades';
import './essaiDecors.css';
import { HEURES, HEURE_NOM, heureOn, setHeure, type Heure } from './heures';
import { SAISONS, SAISON_NOM, saisonOn, setSaison, type Saison } from './saisons';
import { FONDS, fondOn, setFond, type Fond } from './lieux';
import { QUALITES, essayerQualite, qualiteOn, type Qualite } from './qualite';
import { avis, mesurer } from './essaiHeures';
import { peser, type Scene3D } from './essaiPoids';
import { COUPS, ESSAIS, type Essai } from './essaiCoups';
import { anneeDEssai, BATAILLES, batailleDEssai, rencontreDEssai, type BatailleDEssai } from '../engine/essaiAnnee';
import { ROUTE, type Route } from '../engine/rencontres';
import { TITRE_ROUTE } from './rencontres';
import { ANNEES, type Campaign } from '../engine/campaign';
import type { AiLevel, TerrainKey } from '../engine/board';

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

type Camera = Scene3D & { objets?: string; orbit(yaw: number, tilt: number): void; overview(): void; ouvrir?(): void; figurines?: string; enScene?(): boolean };
export interface Acces { /** prépare une partie sur ce lieu, sans la dessiner */ montrer(l: Lieu, seed: number, clan: string): void; dessiner(l: Lieu): void; vue(): Camera | null; quitter(): void; /** une campagne d'essai attend d'être reprise */ essai: boolean; /** joue une année de la campagne, à part des parties du joueur ; null : reprendre l'essai laissé */ annee(faire: ((ai: AiLevel) => Campaign) | null): void; /** pose les deux hommes d'un coup décisif dans l'arène de ce lieu */ poserCoup(l: Lieu, e: Essai): void; /** joue la scène posée ; faux : elle ne peut pas se jouer */ jouerCoup(e: Essai): boolean; /** une embuscade de la campagne, puis l'accueil */ embuscade(b: Bande): void; /** première bataille guidée, comme pour un nouveau joueur ; `question` : depuis la page qui la propose */ guide(question: boolean): void; /** toutes les notes « usages », même pas encore rencontrées */ usages(): void }
/** Valeur voisine dans une liste, en boucle. */
export function voisin(l: string[], v: string, pas: number) { return l[(l.indexOf(v) + pas + l.length) % l.length]; }
type Page = 'decors' | 'coups' | 'jouer';
interface Reglage { nom: string; /** onglets qui le montrent */ pages: string; groupes(): [string, [string, string][]][]; val(): string; /** ce que la ligne montre, si ce n'est pas le nom du choix */ dit?(): string; mettre(v: string): void }
let jouait = false; // rouvert après une partie lancée d'ici, l'atelier revient sur « Jouer »
const attendre = (ms: number) => new Promise(r => setTimeout(r, ms));

export function atelierDecors(acces: Acces) {
  let lieu = LIEUX[0], seed = 42, clan = 'Mitsuboshi', basse = false, tour = 0, defile = false, coups = false, essai = ESSAIS[0];
  let page: Page = jouait ? 'jouer' : 'decors', ouvert = '', plus = false; jouait = false;
  const el = document.createElement('div'); el.id = 'atelier'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Atelier des décors');
  const simple = (l: [string, string][]): [string, [string, string][]][] => [['', l]], ou = (arene: boolean): [string, string][] => LIEUX.filter(x => !!x.arene === arene).map(x => [x.id, x.nom]);
  const reglages: Record<string, Reglage> = {
    coup: { nom: 'Coup', pages: 'coups', groupes: () => COUPS.map(c => [c.titre, c.essais.map(e => [e.id, e.nom])]), val: () => essai.id, mettre: v => { void jouer(ESSAIS.find(x => x.id === v)!); } },
    lieu: { nom: 'Où', pages: 'decors coups', groupes: () => [['Plateau', ou(false)], ['Arène', ou(true)]], val: () => lieu.id, dit: () => (lieu.arene ? 'Arène, ' : 'Plateau, ') + lieu.nom.toLowerCase(), mettre: v => { lieu = LIEUX.find(x => x.id === v)!; void montrer(); } },
    fond: { nom: 'Autour', pages: 'decors', groupes: () => simple(FONDS.map(f => [f.id, f.nom])), val: fondOn, dit: () => lieu.arene ? 'Plateau seulement' : FONDS.find(f => f.id === fondOn())!.nom, mettre: v => { setFond(v as Fond); void montrer(); } },
    saison: { nom: 'Saison', pages: 'decors coups', groupes: () => simple(SAISONS.map(s => [s, SAISON_NOM[s]])), val: saisonOn, mettre: v => { setSaison(v as Saison); void montrer(); } },
    heure: { nom: 'Heure', pages: 'decors coups', groupes: () => simple(HEURES.map(h => [h, HEURE_NOM[h]])), val: heureOn, mettre: v => { setHeure(v as Heure); marquer(); } },
    clan: { nom: 'Adversaire', pages: 'decors coups', groupes: () => simple(['Mitsuboshi', 'Kurogane', 'Yukishiro', 'Shiranami', 'Akagiri', 'Homura'].map(c => [c, c])), val: () => clan, mettre: v => { clan = v; void montrer(); } },
    cam: { nom: 'Caméra', pages: 'decors', groupes: () => simple([['haut', 'Habituelle'], ['bas', 'Au plus bas']]), val: () => basse ? 'bas' : 'haut', mettre: v => { basse = v === 'bas'; marquer(); const c = acces.vue(); if (c) cadrer(c); } },
    qualite: { nom: 'Qualité', pages: 'plus', groupes: () => simple(QUALITES.map(q => [q.v, q.t])), val: qualiteOn, mettre: v => { essayerQualite(v as Qualite); marquer(); } },
  };
  const lien = (fait: string, t: string, seul = '') => `<button class="lien" data-fait="${fait}"${seul && ` data-seul="${seul}"`}>${t}</button>`;
  const ligne = (k: string) => { const x = reglages[k]; return `<div class="reglage" data-seul="${x.pages}"><div class="ligne" role="group" aria-label="${x.nom}"><span>${x.nom}</span><button class="fleche" data-r="${k}" data-pas="-1" aria-label="${x.nom} : choix précédent">‹</button><button class="valeur" data-ouvre="${k}" aria-expanded="false"></button><button class="fleche" data-r="${k}" data-pas="1" aria-label="${x.nom} : choix suivant">›</button></div>
<div class="liste" data-liste="${k}" hidden>${x.groupes().map(([t, l], i) => `<div data-groupe="${k}${i}">${t && `<h2>${t}</h2>`}<div class="g">${l.map(([v, n]) => `<button data-${k}="${v}">${n}</button>`).join('')}</div></div>`).join('')}</div></div>`; };
  const bloc = (t: string, l: string) => `<h2>${t}</h2><div class="g">${l}</div>`;
  el.innerHTML = `<div class="tete"><div class="g" role="group" aria-label="Que veux-tu voir ?"><button data-page="decors">Décors</button><button data-page="coups">Coups décisifs</button><button data-page="jouer">Jouer</button></div><button class="fleche" data-fait="reduire" aria-expanded="true" aria-label="Réduire" title="Réduire">−</button></div><div data-corps>
${['coup', 'lieu', 'fond', 'saison', 'heure', 'clan', 'cam'].map(ligne).join('')}
<div data-seul="jouer">${bloc('Campagne, au printemps de l\'année', Array.from({ length: ANNEES }, (_, i) => `<button class="lien" data-annee="${i + 1}" title="${acces.essai ? 'Remplace l\'essai laissé en route' : 'Tes parties gardées ne changent pas'}">${i ? i + 1 + 'e' : '1re'}</button>`).join('') + (acces.essai ? lien('reprendre', 'Reprendre') : ''))}
${bloc('Embuscade sur la route', '<button class="lien" data-bande="nobushi">Nobushi</button><button class="lien" data-bande="ronin">Rōnin</button><button class="lien" data-bande="chasseurs">Chasseurs</button>')}
${bloc('Bataille particulière', Object.entries(BATAILLES).map(([k, t]) => `<button class="lien" data-bataille="${k}">${t}</button>`).join(''))}
${bloc('Rencontre sur la route', ROUTE.map(r => `<button class="lien" data-rencontre="${r}">${TITRE_ROUTE[r]}</button>`).join(''))}
${bloc('Première bataille guidée', lien('guide', 'La bataille') + lien('question', 'Depuis la question'))}${bloc('Au temps des samouraïs', lien('usages', 'Toutes les notes'))}</div>
<div class="plus" data-plus hidden>${ligne('qualite')}<div class="gestes">${lien('defile', 'Tout faire défiler', 'decors')}${lien('ouverture', 'Revoir l\'ouverture', 'decors')}${lien('mesure', 'Mesurer la fluidité', 'decors')}</div></div>
<div class="gestes bas">${lien('tirage', 'Autre tirage', 'decors')}${lien('cacher', 'Image seule', 'decors')}${lien('rejouer', 'Rejouer', 'coups')}${lien('suite', 'Tous à la suite', 'coups')}<button class="lien" data-fait="plus" data-seul="decors coups" aria-expanded="false">Plus…</button>${lien('quitter', 'Quitter')}</div>
<p data-dit role="status"></p></div>`;
  document.body.appendChild(el);
  const $ = (s: string) => el.querySelector(s) as HTMLElement, dire = (t: string) => { const d = $('[data-dit]'); d.textContent = t; d.classList.toggle('long', t.split('\n').length > 3); };
  const marquer = () => {
    el.querySelectorAll<HTMLElement>('[data-seul]').forEach(x => { x.hidden = !x.dataset.seul!.split(' ').some(p => p === page || p === 'plus'); });
    el.querySelectorAll<HTMLButtonElement>('[data-page]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.page === page)));
    for (const k in reglages) {
      const r = reglages[k], v = r.val(), fige = k === 'fond' && !!lieu.arene, b = $(`[data-ouvre=${k}]`) as HTMLButtonElement;
      el.querySelectorAll<HTMLButtonElement>(`[data-${k}]`).forEach(x => { x.setAttribute('aria-pressed', String(x.dataset[k] === v)); x.disabled = fige; });
      el.querySelectorAll<HTMLButtonElement>(`[data-r=${k}]`).forEach(x => { x.disabled = fige; });
      b.textContent = r.dit ? r.dit() : r.groupes().flatMap(g => g[1]).find(x => x[0] === v)![1]; b.disabled = fige; b.setAttribute('aria-expanded', String(ouvert === k)); $(`[data-liste=${k}]`).hidden = ouvert !== k || fige;
    }
    $('[data-groupe=lieu0]').hidden = page === 'coups'; // un coup décisif se joue toujours dans l'arène
    $('[data-plus]').hidden = !plus || page === 'jouer'; $('[data-fait=plus]').setAttribute('aria-expanded', String(plus)); $('[data-fait=ouverture]').hidden = page !== 'decors' || !!lieu.arene || fondOn() === 'aucun';
    $('[data-fait=defile]').textContent = defile ? 'Arrêter le défilement' : 'Tout faire défiler';
  };
  /** Attend que l'image demandée soit complète ; null si une autre a été demandée entre-temps. */
  const pret = async () => { const n = tour; for (let i = 0; i < 400; i++) { await attendre(100); if (n !== tour) return null; const v = acces.vue(); if (v && v.objets === 'ok' && (!coups || v.figurines === 'ok')) return v; } return null; };
  const cadrer = (v: Camera) => { v.overview(); if (basse && !coups) v.orbit(0, -2); };
  const montrer = async () => {
    const n = ++tour, s = saisonOn(), h = heureOn(), f = fondOn(); acces.montrer(lieu, seed, clan); setSaison(s); setHeure(h); setFond(f); if (coups) acces.poserCoup(lieu, essai); else acces.dessiner(lieu); // une nouvelle partie tire sa saison et son heure : on garde celles de l'atelier
    marquer(); dire('Préparation du décor…');
    const v = await pret(); if (n !== tour) return false; if (v) cadrer(v); dire(v ? (coups ? 'Choisis un coup : il se joue aussitôt.' : '') : 'Le décor tarde à venir, recommence.'); return !!v;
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
  const reduire = () => { const c = $('[data-corps]'), b = $('[data-fait=reduire]'); c.hidden = !c.hidden; b.textContent = c.hidden ? '+' : '−'; b.title = c.hidden ? 'Déplier' : 'Réduire'; b.setAttribute('aria-label', b.title); b.setAttribute('aria-expanded', String(!c.hidden)); };
  // image seule : un clic ou une touche ramène l'interface, sans rien faire d'autre dans le jeu
  const revenir = (e: Event) => { if (!document.body.classList.contains('atelier-nu') || (e as KeyboardEvent).key === 'F9') return; e.preventDefault(); e.stopPropagation(); if (e.type !== 'pointerdown') nu(false); };
  const EV = ['pointerdown', 'click', 'keydown'] as const; EV.forEach(n => window.addEventListener(n, revenir, true));
  const fermer = () => { tour++; essayerQualite(null); defile = false; nu(false); EV.forEach(n => window.removeEventListener(n, revenir, true)); window.removeEventListener('keydown', echap, true); el.remove(); };
  el.addEventListener('click', async e => {
    const b = (e.target as HTMLElement).closest('button'); if (!b) return; b.blur(); // Espace doit rester « Vue d'ensemble »
    const d = b.dataset, k = d.r || Object.keys(reglages).find(x => d[x]), garde = ['defile', 'reduire', 'cacher', 'plus'];
    if (!(d.ouvre || garde.includes(d.fait!) || k === 'heure' || k === 'qualite')) arreter(); // regarder un réglage, ou changer la lumière, laisse défiler
    if (d.page) {
      page = d.page as Page; ouvert = page === 'coups' ? 'coup' : ''; const c = page === 'jouer' ? coups : page === 'coups'; // « Jouer » laisse derrière lui la scène en place
      if (c !== coups) { coups = c; if (coups && !lieu.arene) lieu = LIEUX.find(x => x.arene === lieu.domine)!; void montrer(); } else marquer();
    }
    else if (d.ouvre) { ouvert = ouvert === d.ouvre ? '' : d.ouvre; if (ouvert && ouvert !== 'qualite' && !defile) plus = false; marquer(); }
    else if (k) { const r = reglages[k]; r.mettre(d.r ? voisin(r.groupes().filter(g => !(coups && g[0] === 'Plateau')).flatMap(g => g[1].map(x => x[0])), r.val(), +d.pas!) : d[k]!); }
    else if (d.fait === 'plus') { plus = !plus; ouvert = ''; marquer(); }
    else if (d.fait === 'rejouer') void jouer(essai);
    else if (d.fait === 'suite') { dire('Un clic passe au suivant, Échap arrête.'); void enchainer(); }
    else if (d.fait === 'reduire') reduire();
    else if (d.fait === 'tirage') { seed = 1 + Math.floor(Math.random() * 99999); void montrer(); }
    else if (d.fait === 'defile') { if (defile) arreter(); else void defiler(); }
    else if (d.fait === 'ouverture') { basse = false; marquer(); acces.vue()?.ouvrir?.(); }
    else if (d.fait === 'cacher') nu(true);
    else if (d.fait === 'quitter') acces.quitter();
    else if (d.fait === 'guide' || d.fait === 'question') { jouait = true; acces.guide(d.fait === 'question'); }
    else if (d.fait === 'usages') { jouait = true; acces.usages(); }
    else if (d.annee) { jouait = true; acces.annee(ai => anneeDEssai(+d.annee!, 1 + Math.floor(Math.random() * 99990), ai)); }
    else if (d.fait === 'reprendre') { jouait = true; acces.annee(null); }
    else if (d.rencontre) { jouait = true; acces.annee(ai => rencontreDEssai(d.rencontre as Route, 1 + Math.floor(Math.random() * 99990), ai)); }
    else if (d.bataille) { jouait = true; acces.annee(ai => batailleDEssai(d.bataille as BatailleDEssai, 1 + Math.floor(Math.random() * 99990), ai)); }
    else if (d.bande) { jouait = true; acces.embuscade(d.bande as Bande); }
    else if (d.fait === 'mesure') {
      const bs = [...el.querySelectorAll('button')], n = tour; bs.forEach(x => { x.disabled = true; }); const q = qualiteOn(); dire('Mesure en cours…');
      try { const v = await pret(); if (v && n === tour) { // les deux modes à la suite, sur la même image
        const l: string[] = []; for (const x of QUALITES) { dire(`Mesure en cours : ${x.t}…`); essayerQualite(x.v); const m = await mesurer(v, heureOn(), 3000); l.push(`${x.t} : ${m.ips} images/s, ${m.ms.toFixed(1).replace('.', ',')} ms, ${avis(m.ms)}`); }
        essayerQualite('elevee'); l.push(...await peser(v, dire)); // puis ce qui pèse dans l'image entière
        dire(l.join('\n')); } else dire('Le décor tarde à venir, recommence.'); }
      finally { if (el.isConnected) essayerQualite(q); bs.forEach(x => { x.disabled = false; }); marquer(); }
    }
  });
  void montrer();
  return { fermer };
}

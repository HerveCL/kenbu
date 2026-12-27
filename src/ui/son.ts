// Bruitages (PC). Sons choisis par Hervé le 21/12/2026, tous Freesound CC0 (tools/sons/ : recette, licences), coupés et mis au même
// niveau d'avance. Aucun son n'entre dans les règles : l'affichage dit « ce geste commence ici, il porte là », ce module joue.
import { cadence } from './horloge';
import liste from './sons.json';
import bande from '../assets/sons/bruitages.mp3?url&no-inline';
import type { TerrainKey, UnitType, WeaponKey } from '../engine/board';

export type Bruit = keyof typeof liste;
/** Un extrait de la bande : place, durée et moment le plus fort (ms). */
interface Extrait { f: string; t: number; d: number; pic: number }
export const SONS = liste as Record<Bruit, Extrait[]>;

/** Force de chaque bruitage (1 = comme le coup d'un sabre) : l'interface et les pas restent derrière les combats. */
const FORCE: Partial<Record<Bruit, number>> = {
  D1: .3, D2: .35, D3: .32, D4: .4, D5: .45, A19: .35, A21: .35, A5: .5, A15: .8, A17: .7, P1: .4, P3: .5, P5: .6, P6: .6, P7: .6,
  B1: .3, B5: .4, D7: .22, A8: .8, A9: .8, A10: .8, A25: .8, P8: .7, C4: .45, C10: .6, C16: .5, C17: .55, C18: .4, C20: .7, C21: .7,
  C6: 2, // très grave : à force égale, l'oreille l'entend bien moins fort que les autres (sa pointe reste sous le maximum)
  B2: .4, B3: .4, B4: .35, B6: .4, B7: .35, C1: .6, C3: .4, C8: .5, C9: .6, C11: .5, C12: .6, C13: .5, C14: .5, C15: .5, C19: .6,
};
export const COUP: Record<WeaponKey, Bruit> = { wakizashi: 'A1', katana: 'A2', nodachi: 'A3', kanabo: 'A4', yumi: 'A6' };
/** Le coup qui porte sur l'armure ; à l'arc, seulement la flèche tirée de loin. */
export const IMPACT: Record<WeaponKey, Bruit> = { wakizashi: 'A8', katana: 'A8', nodachi: 'A8', kanabo: 'A9', yumi: 'A10' };
/** Bruit des pas selon le terrain ; un cavalier fait sonner ses sabots, sauf dans l'eau. */
export const pas = (t: TerrainKey, type: UnitType): Bruit => t === 'riziere' ? 'D4' : type === 'cavalier' ? 'D5' : t === 'colline' ? 'D2' : t === 'bambou' ? 'D3' : 'D1';

const CLE = 'kenbu.son.v1', CLE_OPT = 'kenbu.son.options.v1';
let volume = 70;
/** Menu Options : tout le son coupé d'un geste (sans perdre le volume choisi), et silence quand le jeu passe en arrière-plan. */
const opt = { muet: false, fondMuet: true };
try { const o = JSON.parse(localStorage.getItem(CLE_OPT) || 'null'); if (o) for (const k of ['muet', 'fondMuet'] as const) if (typeof o[k] === 'boolean') opt[k] = o[k]; } catch { /* réglages de départ */ }
export const optionsSon = (): Readonly<typeof opt> => opt;
export function reglerSon(o: Partial<typeof opt>) {
  Object.assign(opt, o);
  try { localStorage.setItem(CLE_OPT, JSON.stringify(opt)); } catch { /* navigation privée */ }
  if (sortie) sortie.gain.value = gain();
}
try { const v = localStorage.getItem(CLE), n = Number(v); if (v !== null && n >= 0 && n <= 100) volume = n; } catch { /* navigation privée */ }
export const volumeSons = () => volume;
export function reglerVolume(v: number) {
  volume = Math.max(0, Math.min(100, Math.round(v) || 0));
  try { localStorage.setItem(CLE, String(volume)); } catch { /* navigation privée */ }
  if (sortie) sortie.gain.value = gain();
}
/** L'oreille entend mal les petits écarts en haut de l'échelle : courbe au carré. */
const gain = () => opt.muet ? 0 : (volume / 100) ** 2 * 1.4;

/** Force d'une voix enregistrée (l'ouverture), qui suit les mêmes réglages : volume, « Couper tout ». */
export const forceVoix = () => permis() ? Math.min(1, gain()) : 0;

/** Sons joués ou prévus (tests) : bruitage, extrait, délai avant le début (ms). */
export const vus: { k: Bruit; f: string; dans: number; pic: number }[] = [];
let ctx: AudioContext | null = null, sortie: GainNode | null = null, limiteur: AudioNode | null = null;
let tampon: Promise<AudioBuffer | null> | null = null;
/** PC seulement : le jeu ne se joue plus sur téléphone (Hervé, 22/12/2026). Grand écran = PC, même si
 *  l'ordinateur annonce un écran tactile comme pointeur principal : l'affichage PC y était, mais sans aucun son (22/12/2026). */
export const ECRAN_PC = '(min-width:900px) and (any-pointer:fine), (min-width:1100px)';
const permis = () => typeof window !== 'undefined' && !(window as { kenbuFast?: boolean }).kenbuFast && matchMedia(ECRAN_PC).matches;

const charger = () => tampon ||= fetch(bande).then(r => { if (!r.ok) throw new Error('bruitages'); return r.arrayBuffer(); })
  .then(b => ctx!.decodeAudioData(b)).catch(() => { tampon = null; return null; });
/** Tests : la bande est chargée et le navigateur joue. */
export const sonPret = async () => ({ etat: ctx?.state, duree: ctx ? (await charger())?.duration : undefined });
/** Les navigateurs n'autorisent le son qu'après un premier geste du joueur. */
function reveiller(geste = false) {
  if (!permis()) return;
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return; }
    // limiteur : plusieurs sons forts au même instant ne grésillent pas
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 12; lim.attack.value = .002; lim.release.value = .15;
    sortie = ctx.createGain(); sortie.gain.value = gain(); sortie.connect(lim); lim.connect(ctx.destination);
    limiteur = lim;
    void charger();
  }
  // « interrupted » aussi : l'état donné par le navigateur après une veille de l'ordinateur
  // un geste du joueur prouve que le jeu est à l'écran, même si l'application qui le contient le dit caché
  if (ctx.state !== 'running' && (geste || !document.hidden)) void ctx.resume().catch(() => {});
  surveiller();
}
/** Plus de son après une veille ou un casque branché (Hervé, 22/12/2026) : le navigateur peut garder une sortie figée, qui se dit en marche
 *  mais dont l'horloge n'avance plus. Vérifié à chaque geste ; dans ce cas, on repart d'une sortie neuve (la bande déjà lue est gardée). */
export const sonFige = (etat: string, avant: number, apres: number) => etat !== 'running' || apres <= avant;
let guet = 0, refait = -1e9;
function surveiller() {
  if (!ctx || guet) return;
  const c = ctx, t = c.currentTime;
  guet = window.setTimeout(() => { guet = 0; if (ctx === c && !document.hidden && sonFige(c.state, t, c.currentTime)) refaire(); }, 600);
}
function refaire(force = false) {
  if (!ctx || !force && performance.now() - refait < 4000) return;
  refait = performance.now(); const vieux = ctx; ctx = null; sortie = null;
  void vieux.close().catch(() => {}); reveiller(force);
}
if (typeof window !== 'undefined') {
  for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, () => reveiller(true), true);
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (!document.hidden) reveiller(); else if (opt.fondMuet) void ctx.suspend(); });
  navigator.mediaDevices?.addEventListener?.('devicechange', () => refaire()); // casque branché ou débranché
}

/** « Essayer le son » (Options) : joue un bruitage et mesure ce qui sort vraiment du jeu, pour dire où chercher quand on n'entend rien. */
export type Essai = 'ok' | 'coupe' | 'fichier' | 'bloque' | 'muet';
export async function essayerSon(): Promise<Essai> {
  if (opt.muet || volume === 0) return 'coupe';
  const dormir = (ms: number) => new Promise(r => setTimeout(r, ms));
  reveiller(true); if (!ctx) return 'bloque';
  if (!await charger()) return 'fichier';
  const c = ctx, t = c.currentTime; await dormir(400);
  if (ctx === c && sonFige(c.state, t, c.currentTime)) { refaire(true); await dormir(400); if (!ctx || ctx.state !== 'running') return 'bloque'; }
  // Sur un ordinateur chargé l'écran se fige une à trois secondes : le bruit passait entre deux écoutes et le jeu se disait muet à tort.
  // Un écho qu'on n'entend pas (il ne va qu'à la mesure) garde donc sa trace, et on compte le temps à l'horloge du son.
  // Si la sortie est refaite pendant l'essai (`surveiller`), le bruit est parti avec l'ancienne : on le rejoue.
  const limite = performance.now() + 8000; let e: { ctx: AudioContext; ecoute: AnalyserNode; debut: number; fin(): void } | null = null;
  const ecouter = (a: AudioContext, l: AudioNode) => {
    const ecoute = a.createAnalyser(), retard = a.createDelay(1), garde = a.createGain(); ecoute.fftSize = 32768; retard.delayTime.value = .3; garde.gain.value = .95;
    l.connect(ecoute); l.connect(retard); retard.connect(garde); garde.connect(retard); garde.connect(ecoute);
    return { ctx: a, ecoute, debut: a.currentTime, fin: () => { l.disconnect(ecoute); l.disconnect(retard); garde.disconnect(); retard.disconnect(); } };
  };
  try {
    const v = new Float32Array(32768);
    while (performance.now() < limite) {
      if (!ctx || !limiteur) return 'bloque';
      if (e?.ctx !== ctx) { e = ecouter(ctx, limiteur); jouer('A20'); }
      await dormir(40); e.ecoute.getFloatTimeDomainData(v);
      if (v.some(x => Math.abs(x) >= .01)) return 'ok';
      if (e.ctx === ctx && ctx.currentTime - e.debut > 1.5) return 'muet';
    }
    return 'bloque';
  } finally { e?.fin(); }
}

/** Bruits lancés ensemble, qu'on peut faire taire d'un coup (scène passée d'un clic) ; ceux déjà entendus finissent. */
interface Lot { fini: boolean; n: { s: AudioBufferSourceNode; t: number }[] }
let lotEnCours: Lot | null = null;
export function lot(fn: () => void): () => void {
  const l: Lot = lotEnCours = { fini: false, n: [] }; try { fn(); } finally { lotEnCours = null; }
  return () => { l.fini = true; l.n.forEach(x => { if (ctx && x.t > ctx.currentTime) try { x.s.stop(); } catch { /* déjà fini */ } }); };
}
const dernier = new Map<Bruit, string>();
/** Joue un bruitage dans `dans` ms ; `surPic` : le délai vise le moment le plus fort du son (un coup doit claquer à l'impact). */
export function jouer(k: Bruit, o: { dans?: number; surPic?: boolean; force?: number } = {}) {
  if (!permis()) return;
  const v = SONS[k]; let c = v[Math.floor(Math.random() * v.length)];
  if (v.length > 1 && c.f === dernier.get(k)) c = v[(v.indexOf(c) + 1) % v.length]; // jamais deux fois de suite le même
  dernier.set(k, c.f);
  const dans = Math.max(0, (o.dans || 0) / cadence() - (o.surPic ? c.pic : 0)); // combat automatique accéléré : le bruit suit le geste
  vus.push({ k, f: c.f, dans, pic: c.pic }); if (vus.length > 300) vus.shift();
  if (!ctx || !sortie || volume === 0 || opt.muet) return;
  const a = ctx, s = sortie, veut = performance.now() + dans, l = lotEnCours;
  void charger().then(b => {
    if (!b || l?.fini) return;
    const reste = veut - performance.now(); if (reste < -200) return; // chargé trop tard : mieux vaut rien qu'un bruit décalé
    const n = a.createBufferSource(), g = a.createGain();
    n.buffer = b; n.playbackRate.value = k[0] === 'A' || k[0] === 'D' ? .96 + Math.random() * .08 : 1;
    g.gain.value = (FORCE[k] ?? 1) * (o.force ?? 1); n.connect(g); g.connect(s); n.start(a.currentTime + Math.max(0, reste) / 1000, c.t / 1000, c.d / 1000);
    l?.n.push({ s: n, t: a.currentTime + Math.max(0, reste) / 1000 });
  });
}

/** Une marche : deux pas par case à pied, une foulée par case à cheval, au rythme des jambes ; l'armure du taishō cliquette. */
export function marcher(cases: TerrainKey[], type: UnitType, step: number, attente = 0) {
  cases.forEach((t, i) => {
    const k = pas(t, type);
    if (type === 'cavalier') jouer(k, { dans: attente + i * step }); else for (const p of [.2, .7]) jouer(k, { dans: attente + (i + p) * step, surPic: true });
    if (type === 'roi') jouer('D7', { dans: attente + (i + .2) * step });
  });
}
export interface Touche { type: UnitType; mort: boolean; recule: boolean }
/** Un coup dans l'arène : geste de l'arme, puis réaction de ceux qui le reçoivent, calée sur l'impact (`impact` ms).
 *  `tir` : moments où la corde se tend et où la flèche part, pour que le bruit suive l'image. */
export function coup(arme: WeaponKey, contact: boolean, debut: number, impact: number, touches: Touche[], tir = { tendre: debut, lacher: impact - 90 }) {
  if (arme === 'yumi' && !contact) { if (impact - debut > 500) jouer('A5', { dans: tir.tendre }); jouer('A6', { dans: tir.lacher, surPic: true }); }
  else { const k = arme === 'yumi' ? 'A7' : COUP[arme]; jouer(k, { dans: impact - (k === 'A7' ? 0 : 60), surPic: true }); }
  touches.forEach((t, i) => {
    const d = impact + i * 110;
    if (arme !== 'yumi' || !contact) jouer(IMPACT[arme], { dans: d, surPic: true, force: i ? .6 : 1 });
    if (t.mort) { jouer(t.type === 'cavalier' ? 'A17' : 'A15', { dans: d + 40 }); jouer('A16', { dans: d + 650, surPic: true }); return; }
    if (arme === 'kanabo' && i === 0) { if (t.recule) jouer('A11', { dans: d + 60 }); else jouer('A12', { dans: d + 80, surPic: true }); }
    jouer('A14', { dans: d + 30, force: i ? .7 : 1 });
  });
}

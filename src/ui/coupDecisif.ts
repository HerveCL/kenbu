/* Kenbu – coup décisif (Hervé, 26/12/2026) : quand le dernier ennemi d'un combat ou un chef tombe, la mort est mise en scène.
   Quelques plans courts, puis l'image se fige en estampe, barrée d'un seul trait vermillon, et l'homme tombe. Une fois par combat,
   environ 5 s, un clic la passe, réglage dans Options > Partie. Affichage seulement : le coup est déjà joué par les règles.
   Cinq genres selon l'arme et la troupe : duel au sabre, kanabō, flèche (gestes Mixamo, src/assets/coups/, préparés par
   tools/objets/coups.mjs), « cheval » : le cavalier au galop ou son cheval cabré, et « bref » : le coup du jeu, vu de face (éclaireur, contre un cavalier). Chaque genre a plusieurs scènes (SCENES),
   tirées au hasard sans revoir les dernières (Hervé, 26/12/2026 : « ne pas toujours mettre les mêmes »).
   Les gestes sont gardés sans figurine : rotation de chaque os par rapport à son repos ; chaque figurine les prend d'après sa propre
   pose de repos (Pantin). Le temps de la scène suit l'horloge de l'arène ; le vent ralentit avec l'action et s'arrête avec l'estampe. */
import * as THREE from 'three';
import DONNEES from '../assets/coups/coups.json';
import type { Player, UnitType, WeaponKey } from '../engine/board';
import { GRIP, type AnimCtl, type AnimFig } from './anim3d';
import { fleche, trainee } from './arc3d';
import { Developpe, type Rendu } from './estampeVivante';
import { COUP, IMPACT, jouer, lot, type Bruit } from './son';
import { angleDiff } from './marche';

export type Genre = 'duel' | 'kanabo' | 'fleche' | 'bref' | 'cheval';
interface Homme { id: number; owner: Player; type: UnitType }
/** Ce coup mérite-t-il une scène ? Un seul homme touché, et il meurt : dernier ennemi du joueur, ou un chef, dans un camp comme dans l'autre. */
export function decisif(c: { frappeur: Homme | null; blesses: number; morts: Homme[]; restants: Homme[] }): Homme | null {
  const m = c.morts[0]; if (!c.frappeur || c.blesses || c.morts.length !== 1 || m.owner === c.frappeur.owner) return null;
  return m.type === 'roi' || (m.owner === 1 && !c.restants.some(f => f.owner === 1)) ? m : null;
}
/** Scène selon l'arme et les troupes ; `tir` : la figurine a un vrai geste d'archer. */
export function genreDe(a: { type: UnitType; weapon: WeaponKey }, v: { type: UnitType }, tir = true): Genre {
  if (a.weapon === 'yumi') return tir ? 'fleche' : 'bref';
  if (a.type === 'cavalier') return 'cheval';
  if (a.type === 'monomi' || v.type === 'cavalier') return 'bref'; // l'éclaireur : un coup rapide, de face (Hervé, 26/12/2026)
  return a.weapon === 'kanabo' ? 'kanabo' : 'duel';
}

// ---------- scènes ----------
/** Une scène « libre » : un coup seul de Mixamo (`geste`, qui porte à `T`), placé pour que la lame touche ; l'autre est en garde, puis tombe. */
interface Libre { geste: NomGeste; T: number; /** passe à côté de sa cible en la coupant, et s'arrête derrière elle */ passe?: boolean; /** la lame traverse le corps et ressort dans le dos */ perce?: boolean }
interface Fiche { genre: Genre; /** chute de l'homme à pied */ chute?: NomGeste; libre?: Libre; /** trait vermillon : trois points autour du corps, l'attaquant à gauche, sur une image de 720 de haut */ trait?: P3x2 }
type P3x2 = [number, number][];
const fiche = <T extends string>(x: Record<T, Fiche>) => x;
export const SCENES = fiche({
  duel: { genre: 'duel' },
  puissant: { genre: 'duel', chute: 'chute', libre: { geste: 'puissant', T: 1.5 }, trait: [[-70, -300], [80, -60], [30, 235]] },
  descendant: { genre: 'duel', chute: 'chuteD', libre: { geste: 'descendant', T: 0.6 }, trait: [[-270, -230], [60, -80], [240, 200]] },
  passe: { genre: 'duel', chute: 'chuteF', libre: { geste: 'bas', T: 0.92, passe: true }, trait: [[-250, 70], [120, -60], [470, -10]] },
  genou: { genre: 'duel', chute: 'chuteG', libre: { geste: 'genou', T: 0.4 }, trait: [[-320, 120], [20, 190], [340, 30]] },
  estoc: { genre: 'duel', chute: 'chute', libre: { geste: 'estoc', T: 1.06, perce: true }, trait: [[125, -48], [260, -84], [470, -56]] },
  kanabo: { genre: 'kanabo' },
  tour: { genre: 'kanabo', chute: 'chuteP', libre: { geste: 'tour', T: 1 }, trait: [[-360, -40], [40, -190], [390, 20]] },
  balayage: { genre: 'kanabo', chute: 'chuteD', libre: { geste: 'balayage', T: 0.92 }, trait: [[-370, 70], [0, -90], [380, -30]] },
  masse: { genre: 'kanabo', chute: 'chute', libre: { geste: 'puissant', T: 1.5 }, trait: [[40, -320], [-30, -90], [90, 200]] },
  fleche: { genre: 'fleche', chute: 'chute' },
  flecheFace: { genre: 'fleche', chute: 'chuteG' },
  flecheGenoux: { genre: 'fleche', chute: 'chuteF' },
  bref: { genre: 'bref', chute: 'chute' },
  brefCote: { genre: 'bref', chute: 'chuteG' },
  galop: { genre: 'cheval', chute: 'chuteG', trait: [[-330, 40], [30, -70], [400, -20]] },
  cabre: { genre: 'cheval', chute: 'chuteP', trait: [[-60, -270], [-22, -40], [-70, 180]] },
});
export type Scene = keyof typeof SCENES;
export const scenesDe = (g: Genre) => (Object.keys(SCENES) as Scene[]).filter(s => SCENES[s].genre === g);
/** Chutes : dernier instant montré, et moment où le corps touche le sol (s). */
const CHUTES: Partial<Record<NomGeste, { fin: number; sol: number }>> = { chute: { fin: 2.1, sol: 1.25 }, chuteG: { fin: 2.4, sol: 1.6 }, chuteD: { fin: 2.64, sol: 2.05 }, chuteF: { fin: 2.72, sol: 2.2 }, chuteP: { fin: 1.25, sol: 0.8 } };
/** Tire une scène de ce genre : jamais la dernière vue, et on évite la moitié la plus récente. `ok` : celles qui tiennent sur ce terrain. */
export function tirer(g: Genre, vues: readonly string[], ok: (s: Scene) => boolean = () => true, hasard = Math.random): Scene {
  const toutes = scenesDe(g), bonnes = toutes.filter(ok), L0 = bonnes.length ? bonnes : toutes, deja = vues.filter(v => (L0 as string[]).includes(v));
  const recentes = [...new Set(deja.reverse())].slice(0, Math.max(L0.length > 1 ? 1 : 0, L0.length >> 1)), L1 = L0.filter(s => !recentes.includes(s));
  return L1[Math.min(L1.length - 1, Math.floor(hasard() * L1.length))];
}

const CLE = 'kenbu.scenes.v1';
/** Tire la scène du joueur et la retient : d'une partie à l'autre, il ne revoit pas la même deux fois de suite. */
export function choisirScene(g: Genre, ok: (s: Scene) => boolean): Scene {
  let vues: string[] = []; try { const v: unknown = JSON.parse(localStorage.getItem(CLE) || '[]'); if (Array.isArray(v)) vues = v.filter(x => typeof x === 'string'); } catch { /* navigation privée */ }
  const s = tirer(g, vues, ok); try { localStorage.setItem(CLE, JSON.stringify([...vues, s].slice(-24))); } catch { /* navigation privée */ }
  return s;
}

// ---------- plans ----------
type P3 = [number, number, number];
/** Caméra : le long de l'axe du coup (vers la victime), de côté, hauteur ; `v` = point regardé. */
interface Cam { p: P3; v: P3; fov: number }
interface Etat {
  /** vue du jeu, poussée vers les deux hommes (0 à 1) */ jeu?: number;
  /** temps du geste (s) : attaquant, victime (null : encore en garde) */ a?: number; b?: number | null;
  cam?: Cam; flou?: number; /** flou du décor : plein au-dessus de sol[0], nul sous sol[1] (part de la hauteur) */ sol?: [number, number]; vig?: number; /** longueur du sillage de la lame (s) */ lame?: number;
  encre?: number; trait?: number; /** vitesse du vent */ vent: number; /** flèche en vol (0 à 1) */ vol?: number; plantee?: boolean; /** arme du vaincu couchée au sol */ aTerre?: boolean; /** cavalier : où est son cheval le long de l'axe (0 = la victime), cheval cabré (0 à 1), bras : levé (0), au contact (1), derrière lui (2) */ va?: number; cabre?: number; bras?: number; /** retour à la pose du jeu (0 à 1) */ retour?: number;
}
export interface Plan { nom: string; ms: number; f: (u: number, s: number) => Etat }
const S = (u: number) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, L = (a: number, b: number, u: number) => a + (b - a) * u;
const mel = (a: Cam, b: Cam, u: number): Cam => ({ p: a.p.map((v, i) => L(v, b.p[i], u)) as P3, v: a.v.map((v, i) => L(v, b.v[i], u)) as P3, fov: L(a.fov, b.fov, u) });
/** Caméra qui tourne autour du milieu du duel. */
const autour = (ang: number, d: number, h: number, y: number, dx = 0, fov = 28): Cam => ({ p: [dx - Math.sin(ang) * d, -Math.cos(ang) * d, h], v: [dx, 0, y], fov });
const PI = Math.PI, ESTAMPE = 1150;
const entree: Plan = { nom: 'entree', ms: 300, f: u => ({ jeu: S(u), vent: 1 }) };
const retour = (a: number, b: number): Plan => ({ nom: 'retour', ms: 450, f: u => ({ jeu: 1 - S(u), a, b, aTerre: true, plantee: true, retour: S(u), vent: 1 }) });
const fige = (a: number, b: number, cam: Cam): Plan => ({ nom: 'estampe', ms: ESTAMPE, f: (_, s) => ({ a, b, cam, encre: Math.min(1, s / 0.1), trait: Math.min(1, s / 0.18), plantee: true, vent: 0 }) });

/** Plans d'une scène. `D` : distance entre les deux cases ; `T` : moment où porte le coup du jeu (s) ; `m` : agrandissement quand un cavalier est là. */
export function plansDe(scene: Scene, D: number, T = 0.66, m = 1, contreCheval = false): Plan[] {
  const f = SCENES[scene], g: Genre = f.genre; if (g === 'cheval') return plansCheval(scene, contreCheval); if (f.libre) return plansLibres(scene, f.libre.T, CHUTES[f.chute!]!.fin);
  if (g === 'duel') { const cote = autour(PI - 0.3, 3.55, 1.95, 0.68); return [entree,
    { nom: 'garde', ms: 650, f: u => ({ a: L(3.9, 4.5, u), b: L(3.9, 4.5, u), cam: mel(autour(PI - 0.35, 4.3, 2.2, 0.72), autour(PI - 0.2, 4, 2.1, 0.72), u), flou: 2.2, sol: [0.38, 0.62], lame: 0.1, vig: 0.32, vent: 0.9 }) },
    { nom: 'elan', ms: 850, f: u => ({ a: L(4.5, 5.04, u), b: L(4.5, 5.04, u), cam: mel(autour(PI + 1.05, 3.2, 1.75, 0.85, -0.25, 26), autour(PI + 1, 2.9, 1.7, 0.85, -0.25, 26), S(u)), flou: 3.5, sol: [0.45, 0.75], lame: 0.08, vig: 0.4, vent: 0.6 }) },
    { nom: 'coup', ms: 750, f: u => ({ a: L(5.04, 5.34, u), b: L(5.04, 5.34, u), cam: autour(PI - 0.3, L(3.7, 3.55, u), 1.95, 0.68), flou: 3, sol: [0.4, 0.66], lame: 0.1, vig: 0.36, vent: 0.4 }) },
    fige(5.34, 5.34, cote),
    { nom: 'chute', ms: 1500, f: u => { const t = L(5.36, 7.2, u ** 1.25); return { a: t, b: t, cam: mel(autour(PI + 0.5, 4.1, 2.2, 0.6), autour(PI + 0.35, 4.6, 2.45, 0.48), S(u)), flou: 2, sol: [0.3, 0.55], vig: 0.32, vent: 1 }; } },
    retour(7.2, 7.4)]; }
  if (g === 'kanabo') { const cote: Cam = { p: [-0.35, 3.2, 1.45], v: [-0.3, 0, 0.66], fov: 30 }, d = (a: number, b: number, u: number) => ({ a: L(a, b, u), b: L(a, b, u) }); return [entree,
    { nom: 'pied', ms: 750, f: u => ({ ...d(1.13, 1.6, u), cam: mel({ p: [-0.75, 3.5, 1.35], v: [-0.5, 0, 0.72], fov: 30 }, { p: [-0.65, 3.35, 1.3], v: [-0.4, 0, 0.68], fov: 30 }, u), flou: 2.6, sol: [0.4, 0.66], vig: 0.34, vent: 0.7 }) },
    { nom: 'genoux', ms: 500, f: u => ({ ...d(1.68, 2.1, u), cam: mel({ p: [-2.1, 2.3, 1.75], v: [0.1, -0.1, 0.5], fov: 30 }, { p: [-2, 2.15, 1.7], v: [0.1, -0.1, 0.48], fov: 29 }, u), flou: 2.4, sol: [0.3, 0.55], vig: 0.36, vent: 0.7 }) },
    { nom: 'arme', ms: 850, f: u => ({ ...d(2.3, 2.74, u ** 0.9), cam: mel({ p: [1.15, 2.1, 0.75], v: [-0.75, 0, 0.92], fov: 32 }, { p: [1.05, 1.95, 0.72], v: [-0.7, 0, 0.95], fov: 31 }, S(u)), flou: 2.8, sol: [0.55, 0.85], lame: 0.1, vig: 0.4, vent: 0.5 }) },
    { nom: 'coup', ms: 320, f: u => ({ ...d(2.7, 2.83, u), cam: cote, flou: 3, sol: [0.4, 0.66], lame: 0.09, vig: 0.36, vent: 0.4 }) },
    fige(2.83, 2.83, cote),
    { nom: 'chute', ms: 1350, f: u => ({ ...d(2.85, 3.9, u ** 1.2), cam: mel({ p: [-0.2, 3.6, 1.7], v: [-0.2, 0, 0.55], fov: 30 }, { p: [0, 3.9, 1.95], v: [-0.15, 0, 0.42], fov: 30 }, S(u)), flou: 2, sol: [0.3, 0.55], vig: 0.32, aTerre: true, vent: 1 }) },
    retour(4.3, 4.6)]; }
  const haut = (c: Cam): Cam => ({ p: [c.p[0], c.p[1] * m, c.p[2] * m], v: [c.v[0], c.v[1], c.v[2] * m], fov: c.fov }); // un cavalier : plus loin, plus haut
  const fin = m > 1 ? 2.1 : CHUTES[f.chute!]!.fin, autre = scene !== g, long = fin > 2.2 ? 1750 : 1450; // à cheval, c'est la chute du jeu
  const chute: Plan = { nom: 'chute', ms: long, f: u => ({ a: g === 'fleche' ? 1.4 : L(T, T * 1.6, u), b: L(0.12, fin, u ** (long > 1500 ? 1.05 : 1.2)), plantee: true, cam: haut(autre ? mel({ p: [D - 2.3, 2, 1.2], v: [D - 0.1, 0, 0.6], fov: 32 }, { p: [D - 2.5, 2.3, 1.5], v: [D - (scene === 'flecheGenoux' ? 0.5 : 0.1), 0, 0.4], fov: 32 }, S(u)) : mel({ p: [D - 1.5, 3, 1.75], v: [D + 0.1, 0, 0.58], fov: 30 }, { p: [D - 1.1, 3.3, 1.75], v: [D + 0.35, 0, 0.32], fov: 30 }, S(u))), flou: 2, sol: [0.3, 0.55], vig: 0.32, vent: 1 }) };
  if (scene === 'flecheFace') { const cote = haut({ p: [D - 2.2, 1.7, 1.25], v: [D - 0.35, 0, 0.8], fov: 30 }); return [entree, // l'archer vise presque l'objectif
    { nom: 'corde', ms: 1000, f: u => ({ a: L(0.42, 0.84, u), b: null, cam: haut(mel({ p: [2.7, 0.75, 1], v: [0, -0.02, 0.95], fov: 26 }, { p: [2.35, 0.55, 1.02], v: [0, -0.02, 1.05], fov: 22 }, S(u))), flou: 3, sol: [0.5, 0.85], vig: 0.4, vent: 0.8 }) },
    { nom: 'visee', ms: 550, f: u => ({ a: u < 0.6 ? L(0.84, 0.895, u / 0.6) : L(0.905, 0.96, (u - 0.6) / 0.4), b: null, ...(u >= 0.6 ? { vol: L(0.03, 0.4, (u - 0.6) / 0.4) } : {}), cam: haut(mel({ p: [D * 0.5, 3.6, 1.7], v: [D * 0.5, 0, 0.75], fov: 34 }, { p: [D * 0.5 + 0.2, 3.5, 1.65], v: [D * 0.5 + 0.15, 0, 0.75], fov: 33 }, u)), flou: 1.8, sol: [0.35, 0.7], vig: 0.38, vent: 0.4 }) },
    { nom: 'coup', ms: 320, f: u => ({ a: 1.1, b: u < 0.55 ? null : L(0, 0.1, (u - 0.55) / 0.45), ...(u < 0.55 ? { vol: L(0.5, 0.97, u / 0.55) } : { plantee: true }), cam: cote, flou: 2.6, sol: [0.4, 0.66], vig: 0.36, vent: 0.3 }) },
    fige(1.1, 0.1, cote), chute, retour(1.4, fin + 0.1)]; }
  if (scene === 'flecheGenoux') { const cote = haut({ p: [D + 2.1, 1.6, 1.3], v: [D - 0.3, 0, 0.9], fov: 32 }); return [entree, // vue par-dessus l'épaule de l'archer, puis la flèche arrive dans le dos de l'image
    { nom: 'corde', ms: 1000, f: u => ({ a: L(0.42, 0.84, u), b: null, cam: haut(mel({ p: [-1.5, 1.15, 1.75], v: [D * 0.6, 0, 0.7], fov: 34 }, { p: [-1.25, 0.95, 1.6], v: [D * 0.6, 0, 0.75], fov: 30 }, S(u))), flou: 2.2, sol: [0.4, 0.75], vig: 0.4, vent: 0.8 }) },
    { nom: 'visee', ms: 450, f: u => ({ a: u < 0.6 ? L(0.84, 0.895, u / 0.6) : L(0.905, 0.95, (u - 0.6) / 0.4), b: null, ...(u >= 0.6 ? { vol: L(0.03, 0.25, (u - 0.6) / 0.4) } : {}), cam: haut({ p: [1.55, 1.35, 1.1], v: [0.14, 0, 1.06], fov: L(24, 22, u) }), flou: 3, sol: [0.5, 0.85], vig: 0.4, vent: 0.3 }) },
    { nom: 'coup', ms: 450, f: u => ({ a: 1.1, b: u < 0.65 ? null : L(0, 0.1, (u - 0.65) / 0.35), ...(u < 0.65 ? { vol: L(0.3, 0.97, u / 0.65) } : { plantee: true }), cam: cote, flou: 2.4, sol: [0.4, 0.7], vig: 0.38, vent: 0.3 }) },
    fige(1.1, 0.1, cote), chute, retour(1.4, fin + 0.1)]; }
  if (g === 'fleche') { const cote = haut({ p: [D - 1.5, 2.7, 1.55], v: [D - 0.5, 0, 0.74], fov: 30 }); return [entree,
    { nom: 'corde', ms: 950, f: u => ({ a: L(0.42, 0.82, u), b: null, cam: haut(mel({ p: [2, 1.75, 1.15], v: [0.12, 0, 1], fov: 29 }, { p: [1.8, 1.5, 1.1], v: [0.14, 0, 1.06], fov: 26 }, S(u))), flou: 3, sol: [0.5, 0.85], vig: 0.36, vent: 0.8 }) },
    { nom: 'visee', ms: 600, f: u => ({ a: u < 0.75 ? L(0.8, 0.895, u / 0.75) : L(0.905, 0.96, (u - 0.75) / 0.25), b: null, ...(u >= 0.75 ? { vol: L(0.03, 0.3, (u - 0.75) / 0.25) } : {}), cam: haut(mel({ p: [-1.7, 0.75, 1.45], v: [D * 0.5, -0.05, 0.8], fov: 30 }, { p: [-1.6, 0.7, 1.42], v: [D * 0.5, -0.05, 0.8], fov: 28 }, u)), flou: 1.6, sol: [0.35, 0.7], vig: 0.4, vent: 0.4 }) },
    ...(D > 2.2 ? [{ nom: 'vol', ms: 650, f: (u: number): Etat => { const x = L(0.12, 0.8, u) * D; return { a: 1, b: null, vol: L(0.12, 0.8, u), cam: { p: [x - 0.62, 0.85, 1.2 * m], v: [x + 1, -0.1, 0.86 * m], fov: 36 }, flou: 2.2, sol: [0.6, 0.95], vig: 0.4, vent: 0.2 }; } }] : []),
    { nom: 'coup', ms: 260, f: u => ({ a: 1.1, b: u < 0.5 ? null : L(0, 0.1, (u - 0.5) / 0.5), ...(u < 0.5 ? { vol: L(0.6, 0.97, u / 0.5) } : { plantee: true }), cam: cote, flou: 2.6, sol: [0.4, 0.66], vig: 0.36, vent: 0.3 }) },
    fige(1.1, 0.1, cote), chute, retour(1.4, 2.3)]; }
  // le coup du jeu, vu de face : court et presque sans ralenti
  if (scene === 'brefCote') { const cam = haut({ p: [D - 0.55, 2.7, 1.05], v: [D - 0.5, 0, 0.78], fov: 32 }); return [entree, // de côté et de bas, il arrive en courant dans l'image
    { nom: 'elan', ms: 600, f: u => ({ a: L(0, T * 0.45, u), b: null, cam: haut(mel({ p: [-1.6, 1.5, 1.7], v: [D * 0.7, 0, 0.7], fov: 34 }, { p: [-1.2, 1.5, 1.55], v: [D * 0.8, 0, 0.72], fov: 31 }, S(u))), flou: 2.2, sol: [0.4, 0.7], lame: 0.07, vig: 0.38, vent: 0.7 }) },
    { nom: 'coup', ms: 700, f: u => ({ a: L(T * 0.45, T, u), b: u < 0.9 ? null : L(0, 0.06, (u - 0.9) / 0.1), cam, flou: 3, sol: [0.5, 0.8], lame: 0.09, vig: 0.38, vent: 0.7 }) },
    fige(T, 0.06, cam), chute, retour(T * 1.6, fin + 0.1)]; }
  const cote = haut({ p: [D * 0.5 - 0.25, 3.1, 1.85], v: [D * 0.5 + 0.1, 0, 0.7], fov: 30 });
  return [entree,
    { nom: 'elan', ms: 650, f: u => ({ a: L(0, T * 0.45, u), b: null, cam: haut(mel({ p: [D + 1.9, 1.25, 1.95], v: [0.1, -0.1, 0.75], fov: 30 }, { p: [D + 1.75, 1.15, 1.85], v: [0.25, -0.1, 0.75], fov: 28 }, S(u))), flou: 2.6, sol: [0.4, 0.7], lame: 0.07, vig: 0.38, vent: 0.7 }) },
    { nom: 'coup', ms: 700, f: u => ({ a: L(T * 0.45, T, u), b: u < 0.9 ? null : L(0, 0.06, (u - 0.9) / 0.1), cam: cote, flou: 3, sol: [0.4, 0.66], lame: 0.09, vig: 0.36, vent: 0.7 }) },
    fige(T, 0.06, cote), chute, retour(T * 1.6, 2.3)];
}
/** Le cavalier (Hervé, 26/12/2026 : ses deux scènes étaient les mêmes) : il fond sur l'homme au galop et le fauche en passant, ou son cheval se cabre et le renverse.
 *  Repère de la victime ; il passe toujours avec elle sur sa droite, du côté du sabre. */
function plansCheval(scene: Scene, monte: boolean): Plan[] {
  const c = (p: P3, v: P3, fov = 32): Cam => ({ p, v, fov });
  if (scene === 'galop') { // contre un autre cavalier : de plus loin, et de l'avant, sinon le cheval du vaincu cache tout
    const K = monte ? [c([-2.9, 3.3, 1.75], [-0.75, -0.35, 1.05], 38), c([-2.7, 3, 1.7], [-0.2, -0.35, 1.05], 38)] as const : [c([1.7, 3.1, 1.05], [-0.65, -0.2, 0.98], 36), c([2.1, 2.5, 1], [-0.2, -0.25, 0.98], 34)] as const;
    const E0 = monte ? [c([2.7, 1.9, 1.75], [-1.6, -0.5, 1.05], 34), c([2.5, 1.7, 1.65], [-1.3, -0.5, 1.1], 36)] as const : [c([1.55, 0.75, 0.95], [-1.6, -0.2, 1.02], 30), c([1.4, 0.7, 0.9], [-1.4, -0.22, 1.05], 32)] as const; return [entree,
    { nom: 'elan', ms: 1000, f: u => ({ a: L(0, 0.1, u), b: null, va: L(-4.1, -1.9, u), bras: 0, cam: mel(E0[0], E0[1], S(u)), flou: 2.2, sol: [0.4, 0.75], vig: 0.4, vent: 0.9 }) },
    { nom: 'coup', ms: 800, f: u => ({ a: L(0.1, 0.16, u), b: u < 0.94 ? null : L(0, 0.05, (u - 0.94) / 0.06), va: L(-1.9, -0.42, u), bras: S((u - 0.45) / 0.55), cam: mel(K[0], K[1], u), flou: 3, sol: [0.42, 0.7], lame: 0.03, vig: 0.38, vent: 0.5 }) },
    fige2(fige(0.16, 0.05, K[1]), { va: -0.42, bras: 1 }),
    { nom: 'chute', ms: 1700, f: u => ({ a: L(0.16, 0.24, u), b: L(0.06, 2.4, u ** 1.1), va: L(-0.42, 3.3, u ** 0.85), bras: 1 + S(u / 0.22), cam: mel(c([-2.5, 0.95, 0.85], [0.5, -0.1, 0.85], 34), c([-2.8, 1.1, 1.05], [0.5, -0.1, 0.6], 34), S(u)), flou: 1.8, sol: [0.35, 0.65], vig: 0.34, vent: 1 }) },
    retour(0.24, 2.45)]; }
  const K = [c([-0.55, 3.9, 0.85], [-0.75, 0, 1.12], 36), c([-0.45, 3.7, 0.85], [-0.65, 0, 1.12], 35)] as const; return [entree,
    { nom: 'elan', ms: 1050, f: u => ({ a: L(0, 0.08, u), b: null, va: L(-2.1, -1.5, S(u / 0.7)), cabre: S((u - 0.4) / 0.6), bras: 0, cam: mel(c([1.35, 1, 0.62], [-1.2, -0.1, 1.1], 36), c([1.2, 0.9, 0.55], [-1.2, -0.1, 1.35], 40), S(u)), flou: 2.2, sol: [0.4, 0.75], vig: 0.4, vent: 0.8 }) },
    { nom: 'coup', ms: 750, f: u => ({ a: L(0.08, 0.1, u), b: u < 0.92 ? null : L(0, 0.05, (u - 0.92) / 0.08), va: L(-1.5, -0.8, u ** 1.4), cabre: L(1, 0.88, S(u)), bras: 0, cam: mel(K[0], K[1], u), flou: 3, sol: [0.42, 0.7], vig: 0.38, vent: 0.4 }) },
    fige2(fige(0.1, 0.05, K[1]), { va: -0.8, cabre: 0.88, bras: 0 }),
    { nom: 'chute', ms: 1500, f: u => ({ a: L(0.1, 0.2, u), b: L(0.06, 1.25, u ** 1.05), va: -0.8, cabre: 0.88 * (1 - S((u - 0.12) / 0.4)), bras: S((u - 0.3) / 0.4) * 0.6, cam: mel(c([0.1, 3.7, 1.35], [0.1, 0, 0.85], 37), c([0.4, 4, 1.6], [0.45, 0, 0.6], 36), S(u)), flou: 2, sol: [0.3, 0.55], vig: 0.32, vent: 1 }) },
    retour(0.2, 1.3)];
}
const fige2 = (p: Plan, plus: Partial<Etat>): Plan => ({ ...p, f: (u, s) => ({ ...p.f(u, s), ...plus }) });
/** Plans des coups seuls, dans le repère de la victime : l'attaquant vient de −x. */
function plansLibres(scene: Scene, T: number, fin: number): Plan[] {
  const c = (p: P3, v: P3, fov = 30): Cam => ({ p, v, fov });
  /** [départ du geste, début du ralenti, fin du geste], prise de l'élan, prise du coup, prise de la chute */
  const F: Partial<Record<Scene, [[number, number, number], [Cam, Cam], [Cam, Cam], [Cam, Cam], number]>> = {
    puissant: [[0.35, 1.12, 1.78], [c([1.35, 1.15, 1.15], [-1.1, 0, 0.85], 34), c([1.2, 1, 1.05], [-1.05, 0, 0.95], 31)], [c([-0.6, 3.2, 0.8], [-0.55, 0, 0.95], 34), c([-0.55, 3, 0.78], [-0.5, 0, 0.92], 33)], [c([-1.7, 2.6, 1.7], [-0.25, 0, 0.7], 32), c([-1.5, 3, 1.95], [0.1, 0, 0.5], 32)], 900],
    descendant: [[0, 0.42, 1.05], [c([-2.7, 1.5, 1.75], [-0.1, 0, 0.75], 31), c([-2.4, 1.6, 1.6], [-0.2, 0, 0.8], 30)], [c([0.8, 3, 1.3], [-0.5, 0, 0.88], 32), c([0.7, 2.9, 1.25], [-0.48, 0, 0.88], 31)], [c([-1.6, 2.5, 1.6], [-0.2, 0, 0.7], 32), c([-1.4, 2.6, 1.7], [0.05, -0.5, 0.4], 32)], 700],
    passe: [[0.1, 0.72, 1.45], [c([1.9, 0.8, 1.35], [-1, 0, 0.75], 33), c([1.7, 0.75, 1.25], [-0.9, 0, 0.78], 30)], [c([-0.2, 3.5, 1.2], [-0.2, 0, 0.8], 32), c([0.45, 3.3, 1.15], [0.4, 0, 0.8], 32)], [c([-2.7, 1.1, 1], [0.1, 0, 0.72], 32), c([-3, 1.2, 1.05], [0.1, 0, 0.6], 32)], 800],
    genou: [[0, 0.2, 0.75], [c([-1.5, 2.7, 0.7], [-0.7, 0, 0.82], 35), c([-1.3, 2.6, 0.72], [-0.65, 0, 0.84], 33)], [c([0.25, 3.2, 0.95], [-0.5, 0, 0.82], 33), c([0.15, 3.1, 0.92], [-0.48, 0, 0.82], 32)], [c([-1.1, 3.4, 1.6], [-0.3, 0, 0.7], 32), c([-0.9, 3.8, 1.95], [-0.2, 0.3, 0.4], 32)], 750],
    estoc: [[0.3, 0.8, 1.86], [c([1.15, 1.35, 1.2], [-1.05, 0, 0.88], 33), c([1, 1.25, 1.12], [-1, 0, 0.92], 30)], [c([-0.35, 2.75, 1.1], [-0.42, 0, 0.9], 32), c([-0.12, 2.55, 1.08], [-0.2, 0, 0.9], 31)], [c([-0.5, 3.2, 1.3], [-0.1, 0, 0.75], 32), c([-0.1, 3.5, 1.5], [0.15, 0, 0.5], 32)], 900],
    tour: [[0.25, 0.78, 1.5], [c([1.2, 1.5, 1.25], [-0.9, 0, 0.8], 34), c([1.05, 1.4, 1.2], [-0.85, 0, 0.85], 32)], [c([-0.6, 3.1, 1.2], [-0.4, 0, 0.85], 32), c([-0.5, 3, 1.15], [-0.35, 0, 0.85], 31)], [c([-0.9, 3.4, 1.5], [0.35, 0, 0.75], 34), c([-0.5, 3.7, 1.7], [0.75, 0, 0.45], 34)], 850],
    balayage: [[0.25, 0.76, 1.4], [c([-2.3, 1.7, 1.75], [0, 0, 0.75], 31), c([-2, 1.75, 1.6], [-0.1, 0, 0.8], 30)], [c([0.6, 3, 0.95], [-0.5, 0, 0.92], 33), c([0.5, 2.9, 0.92], [-0.48, 0, 0.92], 32)], [c([0.9, 2.9, 1.4], [-0.25, 0, 0.75], 33), c([0.8, 2.7, 1.5], [-0.1, -0.5, 0.45], 33)], 800],
    masse: [[0.35, 1.12, 1.78], [c([-1.7, 2.6, 0.75], [-1, 0, 0.9], 34), c([-1.5, 2.5, 0.75], [-0.9, 0, 0.95], 33)], [c([1.6, 2.2, 1.3], [-0.45, 0, 0.92], 34), c([1.5, 2.1, 1.25], [-0.42, 0, 0.92], 33)], [c([-0.6, 3.4, 1.6], [0, 0, 0.55]), c([-0.3, 3.7, 1.85], [0.3, 0, 0.38])], 900],
  };
  const [[t0, t1, t2], E, K, H, ms] = F[scene]!, long = fin > 2.2 ? 1750 : fin < 1.5 ? 1300 : 1450;
  // estocade (Hervé, 26/12/2026 : on ne voyait pas la lame se planter) : vue de trois quarts dos, la pointe ressort, l'homme se plie dessus, puis elle se retire et il tombe
  const plante: Plan[] = SCENES[scene].libre?.perce ? [{ nom: 'plante', ms: 1000, f: u => ({ a: u < 0.45 ? L(T, T + 0.14, u / 0.45) : L(T + 0.14, 1.5, (u - 0.45) / 0.55), b: L(0.05, 0.24, S(u)), cam: mel(c([1.35, 1.5, 1.25], [-0.15, 0, 0.88], 32), c([1.25, 1.65, 1.2], [-0.2, 0, 0.85], 32), S(u)), flou: 2.4, sol: [0.4, 0.7], vig: 0.36, vent: 0.7 }) }] : [];
  const a0 = plante.length ? 1.5 : T, b0 = plante.length ? 0.24 : 0.06;
  return [entree,
    { nom: 'elan', ms, f: u => ({ a: L(t0, t1, u), b: null, cam: mel(E[0], E[1], S(u)), flou: 2.6, sol: [0.4, 0.7], lame: 0.08, vig: 0.38, vent: 0.7 }) },
    { nom: 'coup', ms: 700, f: u => ({ a: L(t1, T, u), b: u < 0.92 ? null : L(0, 0.05, (u - 0.92) / 0.08), cam: mel(K[0], K[1], u), flou: 3, sol: [0.42, 0.7], lame: 0.1, vig: 0.38, vent: 0.4 }) },
    fige(T, 0.05, K[1]), ...plante,
    { nom: 'chute', ms: long, f: u => ({ a: L(a0, t2, Math.min(1, u * 1.6)), b: L(b0, fin, u ** 1.08), cam: mel(H[0], H[1], S(u)), flou: 2, sol: [0.3, 0.55], vig: 0.32, vent: 1 }) },
    retour(t2, fin + 0.05)];
}
export const dureeDe = (p: Plan[]) => p.reduce((s, x) => s + x.ms, 0);
/** Moment de la scène (ms) où commence ce plan. */
const debutDe = (p: Plan[], nom: string) => dureeDe(p.slice(0, p.findIndex(x => x.nom === nom)));
/** Plan et état à `ms` du début. */
export function etatA(plans: Plan[], ms: number) {
  let t = ms, i = 0; while (i < plans.length - 1 && t >= plans[i].ms) t -= plans[i++].ms; const p = plans[i];
  const s = Math.min(t, p.ms); return { nom: p.nom, e: p.f(s / p.ms, s / 1000) };
}

/** Bruits de la scène, calés sur les plans. */
export function bruitsDe(scene: Scene, plans: Plan[], arme: WeaponKey, v: UnitType): { k: Bruit; dans: number; surPic?: boolean; force?: number }[] {
  const { genre: g, libre, chute: nom } = SCENES[scene], coup = debutDe(plans, 'estampe'), chute = debutDe(plans, 'chute'), cri: Bruit = v === 'cavalier' ? 'A17' : 'A15';
  const pc = plans.find(p => p.nom === 'chute')!, touche = () => { const s = v === 'cavalier' ? 1.25 : CHUTES[nom!]!.sol; let u = 0; while (u < 1 && (pc.f(u, 0).b ?? 0) < s) u += 0.02; return Math.min(u, 0.95) * pc.ms; }; // le corps touche le sol
  const fin = [{ k: 'A20', dans: coup, force: 0.7 }, { k: cri, dans: chute + 60 }, { k: 'A16', dans: chute + (scene === 'duel' ? 1330 : scene === 'kanabo' ? 700 : touche()), surPic: true }] as const;
  if (g === 'fleche') return [{ k: 'A5', dans: debutDe(plans, 'corde') + 150 }, { k: 'A6', dans: debutDe(plans, 'visee') + 450, surPic: true }, { k: 'A10', dans: coup - 130, surPic: true }, ...fin];
  if (g === 'cheval') { const pas = Array.from({ length: scene === 'galop' ? 7 : 2 }, (_, i) => ({ k: 'D5' as Bruit, dans: debutDe(plans, 'elan') + 40 + i * 230, force: 0.8 }));
    return scene === 'galop' ? [...pas, { k: COUP[arme], dans: coup - 60, surPic: true }, { k: IMPACT[arme], dans: coup, surPic: true }, ...fin, ...[0, 1, 2, 3].map(i => ({ k: 'D5' as Bruit, dans: chute + 80 + i * 240, force: 0.6 - i * 0.12 }))]
      : [...pas, { k: 'A17', dans: debutDe(plans, 'elan') + 520, force: 0.9 }, { k: IMPACT.kanabo, dans: coup, surPic: true }, ...fin, { k: 'D5', dans: chute + 760 }]; }
  if (libre) return [{ k: g === 'duel' ? 'A25' : 'D7', dans: 300, force: 0.5 }, { k: 'D7', dans: debutDe(plans, 'elan') + 250, surPic: true, force: 0.7 }, { k: COUP[arme], dans: coup - 60, surPic: true }, { k: IMPACT[arme], dans: coup, surPic: true }, ...fin];
  if (g === 'kanabo') return [{ k: 'A12', dans: debutDe(plans, 'pied') + 380, surPic: true }, { k: 'A14', dans: debutDe(plans, 'pied') + 420, force: 0.8 }, { k: 'D7', dans: debutDe(plans, 'genoux') + 80 }, { k: COUP[arme], dans: coup - 60, surPic: true }, { k: IMPACT[arme], dans: coup, surPic: true }, ...fin];
  return [{ k: g === 'duel' ? 'A25' : 'D7', dans: 300, force: 0.5 }, { k: g === 'duel' ? COUP[arme] : 'D7', dans: debutDe(plans, g === 'duel' ? 'garde' : 'coup') + 350, surPic: true, force: 0.7 }, { k: arme === 'yumi' ? 'A7' : COUP[arme], dans: coup - 60, surPic: true }, { k: IMPACT[arme], dans: coup, surPic: true }, ...fin];
}

// ---------- gestes ----------
interface Geste { t0: number; n: number; dirs: Record<string, THREE.Vector3>; q: Int16Array; h: Int16Array }
type NomGeste = keyof typeof DONNEES.gestes;
const OS = DONNEES.os, RANG = new Map(OS.map((n, i) => [n, i])), lus = new Map<NomGeste, Geste>();
const i16 = (s: string) => new Int16Array(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
function geste(n: NomGeste): Geste {
  let g = lus.get(n); if (g) return g;
  const d = DONNEES.gestes[n], dirs: Geste['dirs'] = {}; for (const [k, v] of Object.entries(d.dirs)) dirs[k] = new THREE.Vector3().fromArray(v);
  lus.set(n, g = { t0: d.t0, n: d.n, dirs, q: i16(d.q), h: i16(d.h) }); return g;
}
const cotes = (c: string) => ({ [c + 'Shoulder']: c + 'Arm', [c + 'Arm']: c + 'ForeArm', [c + 'ForeArm']: c + 'Hand', [c + 'Hand']: c + 'HandMiddle1', [c + 'UpLeg']: c + 'Leg', [c + 'Leg']: c + 'Foot', [c + 'Foot']: c + 'ToeBase' });
const SUITE: Record<string, string> = { Hips: 'Spine', Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head', ...cotes('Left'), ...cotes('Right') };
type Pose = Map<string, THREE.Quaternion>;

/** Une figurine à pied qui joue un geste Mixamo, quelle que soit sa pose de repos. */
export class Pantin {
  readonly os = new Map<string, THREE.Object3D>();
  /** hauteur des hanches au repos (repère du corps) */ readonly ht: number;
  private repos: { nom: string; parent: number; q: THREE.Quaternion; w: THREE.Quaternion; p: THREE.Vector3 }[] = [];
  private accords = new Map<Geste, Map<string, THREE.Quaternion>>();
  constructor(racine: THREE.Object3D, af: Pick<AnimFig, 'data'>) {
    racine.traverse(o => { if ((o as THREE.Bone).isBone && !this.os.has(o.name)) this.os.set(o.name, o); });
    const M: THREE.Matrix4[] = [];
    af.data.bones.forEach((b, i) => {
      const q = new THREE.Quaternion().fromArray(b.r); M[i] = new THREE.Matrix4().compose(new THREE.Vector3().fromArray(b.t), q, new THREE.Vector3().fromArray(b.s)); if (b.p >= 0) M[i].premultiply(M[b.p]);
      this.repos.push({ nom: b.n, parent: b.p, q, w: b.p >= 0 ? this.repos[b.p].w.clone().multiply(q) : q.clone(), p: new THREE.Vector3().setFromMatrixPosition(M[i]) });
    });
    this.ht = this.repos.find(r => r.nom === 'Hips')?.p.y || 0.95;
  }
  /** Pour chaque os : de sa pose de repos à celle du geste (l'os tourné comme celui de Mixamo au repos). */
  private accord(g: Geste) {
    let m = this.accords.get(g); if (m) return m;
    m = new Map(); const A: THREE.Quaternion[] = [], de = new Map(this.repos.map(r => [r.nom, r]));
    this.repos.forEach((r, i) => {
      const s = de.get(SUITE[r.nom]), d = g.dirs[r.nom];
      A[i] = s && d ? new THREE.Quaternion().setFromUnitVectors(s.p.clone().sub(r.p).normalize(), d) : r.parent >= 0 ? A[r.parent] : new THREE.Quaternion();
      if (RANG.has(r.nom)) m!.set(r.nom, A[i].clone().multiply(r.w));
    });
    this.accords.set(g, m); return m;
  }
  /** Rotation de chaque os à `t` secondes du geste ; les doigts gardent leur pose. */
  pose(nom: NomGeste, t: number, tour = 0): Pose {
    const g = geste(nom), k = Math.max(0, Math.min(g.n - 1.001, (t - g.t0) * DONNEES.fps)), i = Math.floor(k), u = k - i, K = this.accord(g), W: THREE.Quaternion[] = [], out: Pose = new Map(), b = new THREE.Quaternion(), N = OS.length * 4;
    const Y = tour ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), tour) : null;
    this.repos.forEach((r, j) => {
      const c = RANG.get(r.nom), pw = r.parent >= 0 ? W[r.parent] : new THREE.Quaternion();
      if (c === undefined) { W[j] = pw.clone().multiply(this.os.get(r.nom)?.quaternion || r.q); return; }
      const w = new THREE.Quaternion().fromArray(g.q, i * N + c * 4).normalize(); w.slerp(b.fromArray(g.q, (i + 1) * N + c * 4).normalize(), u).multiply(K.get(r.nom)!); if (Y) w.premultiply(Y);
      W[j] = w; out.set(r.nom, pw.clone().invert().multiply(w));
    });
    return out;
  }
  /** Hanches (x, hauteur, z), 1 = hauteur au repos. */
  hanches(nom: NomGeste, t: number) { const g = geste(nom), k = Math.max(0, Math.min(g.n - 1.001, (t - g.t0) * DONNEES.fps)), i = Math.floor(k), u = k - i; return [0, 1, 2].map(c => L(g.h[i * 3 + c], g.h[i * 3 + 3 + c], u) / 8192) as P3; }
  appliquer(p: Pose, h: number) { p.forEach((q, n) => this.os.get(n)?.quaternion.copy(q)); this.os.get('Hips')?.position.set(0, h * this.ht, 0); }
  /** De combien les pieds passent sous le sol (repère du corps). */
  enfonce(racine: THREE.Object3D, sol: number) {
    racine.updateMatrixWorld(true); let m = 0; const p = new THREE.Vector3();
    for (const n of ['LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase']) { const o = this.os.get(n), r = this.repos.find(x => x.nom === n); if (o && r) m = Math.max(m, r.p.y * racine.getObjectByName('corps')!.getWorldScale(new THREE.Vector3()).y - (o.getWorldPosition(p).y - sol)); }
    return Math.min(0.14, m);
  }
}

/** Un os tourné pour que `de` aille vers `vers` (directions dans le monde). */
function orienter(o: THREE.Object3D, de: THREE.Vector3, vers: THREE.Vector3) {
  const R = new THREE.Quaternion().setFromUnitVectors(de.normalize(), vers.clone().normalize()), w = o.getWorldQuaternion(new THREE.Quaternion()).premultiply(R);
  o.quaternion.copy(o.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(w)); o.updateWorldMatrix(false, true);
}
const GALOP = Object.fromEntries(Object.entries(DONNEES.galop.os).map(([n, v]) => [n, i16(v)]));
/** Du repère « lame, tranchant » à celui des armes du jeu : lame en +y, tranchant en +x (côté bombé). */
const TRANCHANT = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1)));
/** Creux du poing des deux cavaliers (repère de leur main droite, comme `GRIP`) : leurs doigts se referment plus loin du poignet que ceux des figurines à pied. */
const CREUX = (() => { const y = new THREE.Vector3(0, 1, 0).addScaledVector(GRIP.r.axis, -GRIP.r.axis.y).normalize(); return GRIP.r.at.clone().addScaledVector(y, 0.07).addScaledVector(GRIP.r.axis.clone().cross(y), -0.043); })();
/** Cavalier et cheval : galop, cheval cabré, bras du sabre. Les os reprennent leur pose avec `rendre`. */
export class Monture {
  private os = new Map<string, THREE.Object3D>(); private repos: { o: THREE.Object3D; q: THREE.Quaternion; p: THREE.Vector3 }[] = []; private corps: THREE.Object3D; private prise: { w: THREE.Object3D; q: THREE.Quaternion; p: THREE.Vector3 } | null = null;
  constructor(private racine: THREE.Object3D) {
    this.corps = racine.getObjectByName('corps')!; this.repos.push({ o: this.corps, q: this.corps.quaternion.clone(), p: this.corps.position.clone() });
    racine.traverse(o => { if (!(o as THREE.Bone).isBone) return; const n = o.name.replace(/_\d+$/, '').replace(/[^A-Za-z]/g, ''); if (!this.os.has(n)) this.os.set(n, o); this.repos.push({ o, q: o.quaternion.clone(), p: o.position.clone() }); });
  }
  get complet() { return Object.keys(GALOP).every(n => this.os.has(n)); }
  rendre() { this.repos.forEach(x => { x.o.quaternion.copy(x.q); x.o.position.copy(x.p); }); if (this.prise) { this.prise.w.quaternion.copy(this.prise.q); this.prise.w.position.copy(this.prise.p); } }
  /** `foulee` : nombre de foulées faites. */
  galoper(foulee: number) {
    const N = DONNEES.galop.n, k = ((foulee % 1) + 1) % 1 * N, i = Math.floor(k) % N, b = new THREE.Quaternion();
    for (const [n, v] of Object.entries(GALOP)) this.os.get(n)?.quaternion.fromArray(v, i * 4).normalize().slerp(b.fromArray(v, (i + 1) % N * 4).normalize(), k - Math.floor(k));
    this.corps.position.y += 0.05 * Math.sin(foulee * 2 * PI); // le corps monte et descend à chaque foulée
  }
  /** Debout sur ses pattes arrière, qui restent posées où elles étaient ; les pattes avant se replient devant lui. */
  cabrer(k: number, t: number) {
    if (k <= 0) return; const X = new THREE.Vector3(1, 0, 0), tourne = (n: string, a: number) => { this.os.get(n)?.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(X, a * k)); }, pied = () => { this.racine.updateMatrixWorld(true); return ['rearToeL', 'rearToeR'].map(n => this.os.get(n)!.getWorldPosition(new THREE.Vector3())).reduce((a, b) => a.add(b)).multiplyScalar(0.5); };
    const avant = pied(), bat = 0.16 * Math.sin(t * 9);
    this.corps.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(X, -0.72 * k));
    for (const c of ['L', 'R']) { const s = c === 'L' ? 1 : -1; tourne('rearUpr' + c, 0.3); tourne('rearLwr' + c, 0.42); tourne('rearHorselink' + c, -0.12); tourne('frontUpr' + c, -0.5 + s * bat); tourne('frontLwr' + c, -0.45 - s * 0.12); tourne('frontLeg' + c, 1.35 + s * (0.2 - bat)); tourne('frontHorselink' + c, 0.5); }
    tourne('neck', 0.22);
    const m = pied(), e = avant.sub(m); this.corps.position.add(e.applyQuaternion(this.corps.parent!.getWorldQuaternion(new THREE.Quaternion()).invert()).divideScalar(this.corps.parent!.getWorldScale(new THREE.Vector3()).x)); this.racine.updateMatrixWorld(true);
  }
  /** Bras droit : la main à `m` (longueurs de bras depuis l'épaule ; avant, droite, haut), la lame vers `l`. */
  sabrer(w: THREE.Object3D | null, m: P3, l: P3, axe: THREE.Vector3, flanc: THREE.Vector3) {
    const [A, E, H] = ['RightArm', 'RightForeArm', 'RightHand'].map(n => this.os.get(n)); if (!A || !E || !H) return; this.racine.updateMatrixWorld(true);
    const P = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3()), dir = ([a, b, c]: P3) => new THREE.Vector3().addScaledVector(axe, a).addScaledVector(flanc, b).setY(c), a = P(A), e = P(E), h = P(H), l1 = a.distanceTo(e), l2 = e.distanceTo(h);
    const v = dir(m).multiplyScalar(l1 + l2), d = Math.min(v.length(), (l1 + l2) * 0.985); v.normalize(); // coude : vers le dehors et le bas
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), c = dir([-0.5, 0.7, -0.6]); c.addScaledVector(v, -c.dot(v)).normalize();
    const coude = a.clone().addScaledVector(v, x).addScaledVector(c, y), main = a.clone().addScaledVector(v, d);
    orienter(A, e.sub(a), coude.clone().sub(a)); orienter(E, P(H).sub(P(E)), main.sub(P(E))); if (w) this.empoigner(w, E, H, dir(l));
  }
  /** Le sabre passe dans le poing, la lame du côté du pouce, et le poignet prolonge l'avant-bras (Hervé, 26/12/2026 : il ne tenait pas son sabre).
   *  La prise du jeu convient à sa pose d'attente, pas à un bras levé : la lame y sort du côté du petit doigt. `rendre` la remet. */
  private empoigner(w: THREE.Object3D, E: THREE.Object3D, H: THREE.Object3D, lame: THREE.Vector3) {
    if (!this.prise) this.prise = { w, q: w.quaternion.clone(), p: w.position.clone() }; const Y = new THREE.Vector3(0, 1, 0), g = GRIP.r.axis.clone().negate(); w.position.copy(CREUX).multiplyScalar(this.prise.p.length() / GRIP.r.at.length());
    const repere = (a: THREE.Vector3, b: THREE.Vector3) => { const y = b.clone().addScaledVector(a, -b.dot(a)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, y, a.clone().cross(y))); };
    w.quaternion.copy(repere(g, Y)).multiply(TRANCHANT);
    const bras = H.getWorldPosition(new THREE.Vector3()).sub(E.getWorldPosition(new THREE.Vector3())).normalize(), but = repere(lame.normalize(), bras).multiply(repere(g, Y).invert()), monde = () => E.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(but);
    const q = monde(), os = H.position.clone().normalize(), t = os.dot(new THREE.Vector3(q.x, q.y, q.z)), tour = new THREE.Quaternion(os.x * t, os.y * t, os.z * t, q.w).normalize(); if (tour.w < 0) tour.set(-tour.x, -tour.y, -tour.z, -tour.w); // l'avant-bras prend sa part de la torsion, sinon le poignet se vrille
    E.quaternion.multiply(new THREE.Quaternion().slerp(tour, 0.65)); E.updateWorldMatrix(false, true); H.quaternion.copy(monde()); H.updateWorldMatrix(false, true);
  }
}
/** Bras du cavalier : levé, au contact, derrière lui ; main puis lame (avant, droite, haut). */
export const BRAS: [P3, P3][] = [[[-0.15, 0.35, 0.85], [-0.9, 0.12, 0.48]], [[0.5, 0.7, -0.42], [0.12, 0.98, 0.08]], [[-0.55, 0.62, -0.3], [0, 0.82, 0.57]]];

// ---------- la scène ----------
export interface Acteur { id: number; obj: THREE.Group; /** sa case */ to: THREE.Vector3; type: UnitType; weapon: WeaponKey; af: AnimFig; ctl: AnimCtl }
export interface Lieu { scene: THREE.Scene; camera: THREE.PerspectiveCamera; figures: THREE.Group; /** repères à cacher */ caches: THREE.Object3D[]; obstacles: { x: number; z: number }[]; hauteur: (x: number, z: number) => number; demi: { x: number; z: number }; nuit: boolean; vent: (dt: number) => void }
/** Geste du jeu avancé pas à pas, hors de l'horloge de l'arène. */
class Meneur {
  private t = -1; private h = 1e7;
  constructor(private ctl: AnimCtl, private lancer: () => void) {}
  aller(t: number) {
    if (this.t < 0) { this.ctl.last = 0; this.ctl.once = null; this.ctl.update(this.h); this.lancer(); this.t = 0; }
    while (this.t < t - 1e-6) { const d = Math.min(0.05, t - this.t); this.t += d; this.h += d * 1000; this.ctl.update(this.h); }
  }
}
/** Coup du jeu : part du geste où la lame touche (relevé image par image ; l'éclaireur frappe deux fois, c'est la seconde). */
const PORTE = (t: UnitType) => t === 'monomi' ? 0.615 : t === 'cavalier' ? 0.43 : 0.6;
/** Flèche lâchée après ce temps dans le geste du tir (ms). */
const LACHER = 900;

export class CoupDecisif {
  readonly genre: Genre; readonly scene: Scene; private fiche: Fiche; readonly plans: Plan[]; readonly duree: number;
  /** début (heure de l'arène) */ t0 = 0;
  /** pour les tests et l'interface */ plan = '';
  private axe: THREE.Vector3; private flanc: THREE.Vector3; private origine: THREE.Vector3; private milieu: THREE.Vector3; private dir: number; private cote = 1;
  private monture: Monture | null = null;
  private pa: Pantin | null; private pv: Pantin | null; private ma: Meneur; private mv: Meneur; private D: number; private T = 0;
  private trait3d = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
  private traces: { t: number; a: THREE.Vector3; b: THREE.Vector3 }[] = [];
  private depart: { p: THREE.Vector3; q: THREE.Quaternion; fov: number; near: number };
  private vu: { o: THREE.Object3D; v: boolean }[] = [];
  private recul: number | null = null; private ecart = 0; private repos: { pose: Pose; h: THREE.Vector3; cap: number } | null = null;
  private vol: THREE.Group | null = null; private vise: { de: THREE.Vector3; d: THREE.Vector3; long: number; k: number; tot: number; plante: THREE.Matrix4 } | null = null;
  private armeV: THREE.Object3D | null; private armeV0 = new THREE.Matrix4();
  private dernier = -1; private taire: (() => void) | null = null; private etat: Etat = { vent: 1 };
  constructor(private a: Acteur, private v: Acteur, private l: Lieu, private image: Developpe, choix: (g: Genre, ok: (s: Scene) => boolean) => Scene) {
    const d = v.to.clone().sub(a.to); d.y = 0; this.D = d.length(); this.axe = d.normalize(); this.flanc = new THREE.Vector3(-this.axe.z, 0, this.axe.x); this.dir = Math.atan2(this.axe.x, this.axe.z);
    this.genre = genreDe(a, v, !!a.af.clips.shoot); this.milieu = a.to.clone().add(v.to).multiplyScalar(0.5);
    const cheval = this.genre === 'cheval' && a.af.horse ? new Monture(a.obj) : null;
    if (this.genre === 'cheval' && !(cheval?.complet && scenesDe('cheval').some(s => this.tient(s)))) this.genre = 'bref'; // pas la place de galoper ni de se cabrer : le coup du jeu
    this.scene = choix(this.genre, s => this.tient(s)); this.fiche = SCENES[this.scene]; if (this.fiche.genre === 'cheval') this.genre = 'cheval';
    const monte = !!a.af.horse || !!v.af.horse, T = a.ctl.secondes('attack') * PORTE(a.type);
    this.plans = plansDe(this.scene, this.D, T, monte ? 1.3 : 1, !!v.af.horse); this.duree = dureeDe(this.plans);
    this.origine = this.scene === 'duel' ? this.milieu : this.genre === 'kanabo' || this.genre === 'cheval' || this.fiche.libre ? v.to : a.to;
    this.pa = a.af.horse ? null : new Pantin(a.obj, a.af); this.pv = v.af.horse ? null : new Pantin(v.obj, v.af);
    this.ma = new Meneur(a.ctl, () => a.ctl.play(this.genre === 'fleche' ? 'shoot' : 'attack', 0, this.genre === 'fleche' ? LACHER : undefined));
    this.mv = new Meneur(v.ctl, () => v.ctl.play('death'));
    const c = l.camera; this.depart = { p: c.position.clone(), q: c.quaternion.clone(), fov: c.fov, near: c.near };
    this.armeV = this.arme(v); if (this.armeV) { this.armeV.updateMatrix(); this.armeV0.copy(this.armeV.matrix); }
    this.trait3d.name = 'sillage'; this.trait3d.frustumCulled = false; this.trait3d.renderOrder = 7; this.trait3d.visible = false; l.scene.add(this.trait3d);
    this.monture = this.fiche.genre === 'cheval' ? cheval : null;
    this.cote = a.af.horse && (this.genre === 'bref' || this.genre === 'cheval') ? 1 : this.choisirCote(); // à cheval, il frappe sur sa droite
    this.T = T;
  }
  /** Cette scène tient-elle ici ? Personne ne tombe dans un rocher, ni sur l'archer quand il est tout près. */
  private tient(s: Scene) {
    const f: Fiche = SCENES[s], n = f.chute; if (s === 'cabre' && this.v.af.horse) return false; // deux chevaux nez à nez : ils se traverseraient
    if (s === 'galop' && this.l.obstacles.some(o => { const r = new THREE.Vector3(o.x, 0, o.z).sub(this.v.to), x = r.dot(this.axe); return x > -3.4 && x < 2.8 && Math.abs(r.dot(this.flanc) + 0.5) < 0.75; })) return false;
    if (!n || this.v.af.horse) return true; if (s === 'flecheGenoux' && this.D < 2.2) return false;
    const [x, z] = ({ chute: [0, -1.1], chuteG: [0.95, 0], chuteD: [-1.3, 0], chuteF: [0, 1.3], chuteP: [0, -1.4] } as Partial<Record<NomGeste, [number, number]>>)[n]!, p = this.v.to.clone().addScaledVector(this.axe, -z).addScaledVector(this.flanc, x);
    return !this.l.obstacles.some(o => Math.hypot(o.x - p.x, o.z - p.z) < 0.75);
  }
  private arme(x: Acteur) { let m: THREE.Object3D | undefined; const n = x.weapon === 'yumi' ? 'LeftHand' : 'RightHand'; x.obj.traverse(o => { if (!m && o.name === n) m = o.children.find(c => !(c as THREE.Bone).isBone); }); return m || null; }
  private pt(p: P3, cote = this.cote) { return this.origine.clone().setY(0).addScaledVector(this.axe, p[0]).addScaledVector(this.flanc, p[1] * cote).setY(p[2]); }
  /** Le coup peut se filmer des deux côtés : on garde celui où rien ne gêne, plutôt au-dessus des cases que dans les fourrés. */
  private choisirCote() {
    const gene = (c: number) => { let s = c < 0 !== !!this.fiche.libre?.perce ? 0.3 : 0; // estocade : du côté où son propre sabre ne cache pas la lame
      for (const p of this.plans) for (const u of [0, 1]) { const e = p.f(u, u * p.ms / 1000); if (!e.cam) continue;
        const o = this.pt(e.cam.p, c), d = this.milieu.clone().sub(o).setY(0), n = d.length(); d.normalize();
        for (const x of this.l.obstacles) { const r = new THREE.Vector3(x.x - o.x, 0, x.z - o.z), k = r.dot(d); if (k > -0.4 && k < n && r.addScaledVector(d, -k).length() < 0.62) s += 1; }
        s += 0.35 * (Math.max(0, Math.abs(o.x) - this.l.demi.x) + Math.max(0, Math.abs(o.z) - this.l.demi.z)); }
      return s; };
    return gene(1) <= gene(-1) ? 1 : -1;
  }
  commencer(now: number) {
    this.t0 = now; const cacher = (o: THREE.Object3D) => { this.vu.push({ o, v: o.visible }); o.visible = false; };
    this.l.caches.forEach(cacher); this.l.figures.children.forEach(x => x.children.forEach(o => { if (o.name !== 'figurine') cacher(o); })); // vie, emblème : de tous les pions
    this.taire = lot(() => bruitsDe(this.scene, this.plans, this.a.weapon, this.v.type).forEach(b => jouer(b.k, b)));
  }
  /** Avance jusqu'à `now` ; faux quand la scène est finie. */
  avancer(now: number): boolean {
    const ms = now - this.t0; if (ms >= this.duree) return false;
    const { nom, e } = etatA(this.plans, ms); this.plan = nom; this.etat = e;
    this.l.vent(this.dernier < 0 ? 0 : Math.min(100, now - this.dernier) * e.vent); this.dernier = now;
    if (nom === 'entree') { this.a.ctl.update(now); this.v.ctl.update(now); } else this.poser(e);
    this.cadrer(e); this.sillage(e, ms); return true;
  }
  private fig(x: Acteur) { return x.obj.getObjectByName('figurine')!; }
  private ech(x: Acteur) { return this.fig(x).scale.x * (x.obj.getObjectByName('corps')?.scale.x || 1); }
  /** Pose une figurine : cap, et décalage dans son propre repère depuis `o`. */
  private placer(x: Acteur, o: THREE.Vector3, cap: number, X = 0, Z = 0) { this.fig(x).rotation.y = cap; x.obj.rotation.y = 0; x.obj.position.set(o.x + X * Math.cos(cap) + Z * Math.sin(cap), x.to.y, o.z - X * Math.sin(cap) + Z * Math.cos(cap)); }
  private poser(e: Etat) {
    const { a, v, pa, pv, dir, genre } = this; if (e.a === undefined) return;
    if (!this.repos) { // pose du jeu, reprise à la fin
      const pose: Pose = new Map(); pa?.os.forEach((o, n) => { if (RANG.has(n)) pose.set(n, o.quaternion.clone()); });
      this.repos = { pose, h: pa?.os.get('Hips')?.position.clone() || new THREE.Vector3(), cap: dir };
    }
    if ((this.scene === 'duel' || this.scene === 'kanabo') && pa && pv) {
      const sa = this.ech(a) * pa.ht, sv = this.ech(v) * pv.ht, s = (sa + sv) / 2, G = genre === 'duel' ? ['duelA', 'duelV'] as const : ['kanaboA', 'kanaboV'] as const;
      const ha = pa.hanches(G[0], e.a), hv = pv.hanches(G[1], e.b!); pa.appliquer(pa.pose(G[0], e.a), ha[1]); pv.appliquer(pv.pose(G[1], e.b!), hv[1]);
      if (genre === 'duel') { this.placer(a, this.milieu, dir - PI / 2, (ha[0] - 0.92) * s, ha[2] * s); this.placer(v, this.milieu, dir - PI / 2, (hv[0] - 0.92) * s, hv[2] * s); } // le duel se joue le long de x, son milieu à 0,92
      else { this.placer(a, v.to.clone().addScaledVector(this.axe, -2.66 * s), dir, ha[0] * s, ha[2] * s); this.placer(v, v.to.clone().addScaledVector(this.axe, 0.33 * s * S((e.b! - 1.28) / 0.4)), dir + PI, hv[0] * s, hv[2] * s); } // il recule sous le coup de pied
    } else {
      if (this.monture) this.chevaucher(e); else if (this.fiche.libre) this.frapper(e.a, this.fiche.libre); else { this.ma.aller(Math.min(e.a, genre === 'fleche' ? 1.42 : 9)); this.placer(a, a.to, dir - (genre === 'fleche' ? this.fig(a).userData.shootYaw as number || 0 : 0));
      if (genre === 'bref') this.elancer(e.a); }
      if (pv) { // en garde, puis il tombe
        const nom = this.fiche.chute!, k = pv.ht * this.ech(v);
        const m = e.b === null || e.b === undefined ? 0 : S(e.b / 0.16), t = e.b || 0, p = pv.pose('duelV', 3.45, -1.5 * PI), h = pv.hanches('duelV', 3.45), c = pv.hanches(nom, t);
        if (m) { const q = pv.pose(nom, t); p.forEach((x, n) => x.slerp(q.get(n)!, m)); }
        pv.appliquer(p, L(h[1], c[1], m)); this.placer(v, v.to, dir + PI, m * c[0] * k, m * c[2] * k);
      } else { if (e.b !== null && e.b !== undefined) this.mv.aller(e.b); this.placer(v, v.to, dir + PI); }
    }
    for (const [x, p] of [[a, pa], [v, pv]] as const) if (p) x.obj.position.y = x.to.y + p.enfonce(x.obj, x.to.y); // les pieds se posent, ils ne s'enfoncent pas
    a.obj.updateMatrixWorld(true); this.coucherArme(!!e.aTerre && this.scene === 'kanabo'); v.obj.updateMatrixWorld(true);
    if (genre === 'fleche') this.tirer(e);
    if (e.retour) { // le vainqueur reprend sa place et sa pose
      this.monture?.rendre(); const k = this.fiche.libre || this.monture ? 1 : e.retour, f = this.fig(a); // coup seul : l'image change de plan, il est déjà à sa place
      a.obj.position.lerp(a.to, k); f.rotation.y += angleDiff(f.rotation.y, this.repos.cap) * k;
      if (pa) { this.repos.pose.forEach((q, n) => pa.os.get(n)?.quaternion.slerp(q, k)); pa.os.get('Hips')?.position.lerp(this.repos.h, k); }
    }
  }
  /** Cavalier : où est son cheval, son allure, son bras. */
  private chevaucher(e: Etat) {
    const { a, v, D } = this, m = this.monture!, va = e.va ?? -D, galop = this.scene === 'galop'; m.rendre(); this.ma.aller(e.a!);
    this.placer(a, v.to.clone().addScaledVector(this.axe, va).addScaledVector(this.flanc, galop ? (v.af.horse ? -0.85 : -0.56) : -0.1), this.dir); if (e.retour) return;
    if (galop) m.galoper(va / 1.5); else m.cabrer(e.cabre || 0, e.va! * 6);
    const b = e.bras || 0, i = Math.min(1, Math.floor(b)), k = b - i, mix = (j: 0 | 1) => BRAS[i][j].map((x, n) => L(x, BRAS[i + 1][j][n], k)) as P3; if (this.a.weapon !== 'yumi') m.sabrer(this.arme(a), mix(0), mix(1), this.axe, this.flanc);
  }
  /** Coup seul de Mixamo : l'attaquant est placé pour que le milieu de sa lame touche au moment du coup, quelle que soit l'arme. */
  private frapper(t: number, { geste: n, T, passe, perce }: Libre) {
    const { a, v, dir } = this, pa = this.pa!, s = this.ech(a) * pa.ht;
    const poser = (t: number, o: THREE.Vector3) => { const h = pa.hanches(n, t); pa.appliquer(pa.pose(n, t), h[1]); this.placer(a, o, dir, h[0] * s, h[2] * s); };
    if (this.recul === null) {
      poser(T, v.to); a.obj.updateMatrixWorld(true); const w = this.arme(a), p = w ? w.localToWorld(new THREE.Vector3(0, this.longueur(w) * 0.6, 0)).sub(v.to).dot(this.axe) : 1, hanches = pa.hanches(n, T)[2] * s;
      const bout = w ? w.localToWorld(new THREE.Vector3(0, this.longueur(w), 0)).sub(v.to) : null;
      this.ecart = perce && bout ? -bout.dot(this.flanc) : 0; // la lame passe au milieu du corps
      this.recul = passe ? hanches : perce && bout ? bout.dot(this.axe) - 0.34 : Math.max(hanches + 0.98, Math.min(hanches + 1.18, p + 0.08));
    }
    const o = v.to.clone().addScaledVector(this.axe, -this.recul); if (passe) o.addScaledVector(this.axe, 1.9 * S((t - T + 0.62) / 0.85) - 0.95).addScaledVector(this.flanc, -0.5);
    if (perce) o.addScaledVector(this.flanc, this.ecart); poser(t, o);
  }
  private longueur(w: THREE.Object3D) { let l = 0; w.traverse(o => { const g = (o as THREE.Mesh).geometry; if (g) { if (!g.boundingBox) g.computeBoundingBox(); l = Math.max(l, g.boundingBox!.max.y); } }); return l; }
  /** Coup du jeu : ici, l'homme avance vraiment sur sa cible, et le cavalier passe à sa hauteur, elle sur sa droite. */
  private elancer(t: number) {
    const { a, v, D } = this, k = S(t / (this.T * 0.92)), recul = S((t / this.T - 1) / 0.6), // une fois le coup porté, un pas en arrière
       hips = this.pa?.os.get('Hips');
    if (!hips) { a.obj.position.addScaledVector(this.axe, (D - 0.4) * k).addScaledVector(this.flanc, -0.45 * k); a.ctl.loop(t > 0 && t < this.T * 0.9 ? 'walk' : 'idle'); return; }
    a.obj.updateMatrixWorld(true); const h = hips.getWorldPosition(new THREE.Vector3()).sub(a.to), cheval = !!v.af.horse;
    a.obj.position.addScaledVector(this.axe, L(0, D - (cheval ? 0.75 : 0.68), k) - 0.35 * recul - h.dot(this.axe)).addScaledVector(this.flanc, (cheval ? 0.5 * this.cote * k : 0) - h.dot(this.flanc));
    if (cheval) this.fig(a).rotation.y += 0.4 * this.cote * k;
  }
  /** Kanabō : l'arme du vaincu gît à côté de lui, au lieu de lui traverser le corps en tombant. */
  private coucherArme(non: boolean) {
    const w = this.armeV; if (!w?.parent) return;
    if (!non) w.matrix.copy(this.armeV0); else {
      w.parent.updateWorldMatrix(true, false); const M = this.armeV0.clone().premultiply(w.parent.matrixWorld), e = new THREE.Vector3().setFromMatrixScale(M), A = this.pt([-0.35, 0.72, 0.21]), Y = this.pt([0.3, 0.95, 0.21]).sub(A).normalize(), X = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3().crossVectors(X, Y).normalize();
      w.matrix.makeBasis(X, Y, Z).scale(e).setPosition(A).premultiply(w.parent.matrixWorld.clone().invert());
    }
    w.matrix.decompose(w.position, w.quaternion, w.scale);
  }
  private tirer(e: Etat) {
    const { v } = this, cible = (this.pv?.os.get('Spine2') || v.obj.getObjectByName('cavalier') || v.obj);
    if (!this.vise) { // d'où part la flèche : de la corde tendue
      const f = this.a.obj.getObjectByName('fleche'); if (!f || !f.visible || e.a! < 0.8) return;
      const de = f.getWorldPosition(new THREE.Vector3()), k = f.getWorldScale(new THREE.Vector3()).x, b = this.pv ? cible.getWorldPosition(new THREE.Vector3()) : v.to.clone().setY(1.55), d = b.clone().sub(de), long = 0.52 * k, tot = Math.max(0.05, d.length() - long + 0.06); d.normalize();
      this.vol = new THREE.Group(); this.vol.name = 'vol'; this.vol.add(fleche(), trainee()); this.vol.children[0].scale.setScalar(k); this.vol.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); this.l.figures.add(this.vol);
      this.vol.position.copy(de).addScaledVector(d, tot); this.vol.updateMatrixWorld(true); this.vise = { de, d, long, k, tot, plante: cible.matrixWorld.clone().invert().multiply(this.vol.matrixWorld) };
    }
    const f = this.vol!, V = this.vise; f.visible = e.vol !== undefined || (!!e.plantee && !e.retour);
    if (e.vol !== undefined) { f.position.copy(V.de).addScaledVector(V.d, V.tot * e.vol); f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V.d); f.scale.setScalar(1); f.children[1].visible = true; f.children[1].scale.set(V.k * 0.8, V.k * 0.8, Math.max(0.01, Math.min(1.1, V.tot * e.vol))); }
    else if (e.plantee) { cible.updateWorldMatrix(true, false); cible.matrixWorld.clone().multiply(V.plante).decompose(f.position, f.quaternion, f.scale); f.scale.setScalar(1); f.children[1].visible = false; }
    f.updateMatrixWorld(true);
  }
  private cadrer(e: Etat) {
    const c = this.l.camera, d = this.depart, m = this.milieu.clone().setY(0.7);
    if (e.cam) {
      const p = this.pt(e.cam.p), v = this.pt(e.cam.v); p.y = Math.max(p.y, this.l.hauteur(p.x, p.z) + 0.45); c.fov = e.cam.fov; c.position.copy(p); c.lookAt(v);
      // ce qui passe devant l'objectif (branche, rocher) est coupé, jamais le sol qu'on voit en bas de l'image
      const pente = Math.asin(Math.max(-1, Math.min(1, (p.y - v.y) / p.distanceTo(v)))) + c.fov * PI / 360, f = v.clone().sub(p).normalize();
      const sol = pente > 0.02 ? (p.y - 0.16) / Math.sin(pente) * Math.cos(c.fov * PI / 360) * 0.9 : 99, pres = Math.min(...[this.a, this.v].map(x => x.obj.position.clone().setY(0.7).sub(p).dot(f)).filter(x => x > 0.3), this.vol?.visible ? this.vol.position.clone().sub(p).dot(f) : 99) - 0.75;
      c.near = Math.max(0.1, Math.min(sol, pres));
    } else { // la vue du jeu, un peu poussée vers eux
      c.fov = d.fov; c.near = d.near; c.position.copy(d.p).addScaledVector(m.clone().sub(d.p), e.jeu! * 0.3); c.quaternion.copy(d.q); const q = c.quaternion.clone(); c.lookAt(m); q.slerp(c.quaternion, e.jeu!); c.quaternion.copy(q);
    }
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  /** Sillage de la lame de l'attaquant : un voile d'encre claire, là où elle vient de passer. */
  private sillage(e: Etat, ms: number) {
    const w = this.arme(this.a); this.trait3d.visible = false; if (!e.lame || !w || this.a.weapon === 'yumi') { this.traces = []; return; }
    const l = this.longueur(w), t = e.a!; if (this.traces.length && (t < this.traces[0].t || this.traces[0].t < t - 0.4)) this.traces = [];
    this.traces.unshift({ t, a: w.localToWorld(new THREE.Vector3(0, l * 0.55, 0)), b: w.localToWorld(new THREE.Vector3(0, l * 0.98, 0)) }); this.traces = this.traces.filter(x => t - x.t <= e.lame!); void ms;
    const T = this.traces; if (T.length < 2) return;
    let long = 0; for (let i = 1; i < T.length; i++) long += T[i].b.distanceTo(T[i - 1].b);
    const f = Math.min(1, Math.max(0, (long - 0.12) / 0.45)); if (!f) return;
    const pos: number[] = [], col: number[] = [], ix: number[] = []; T.forEach((x, i) => { const k = 0.42 * f * (1 - (t - x.t) / e.lame!) ** 1.5; pos.push(...x.a.toArray(), ...x.b.toArray()); for (const z of [0.3, 1]) col.push(0.9, 0.8, 0.62, k * z); if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); this.trait3d.geometry.dispose(); this.trait3d.geometry = g; this.trait3d.visible = true;
  }
  /** Le trait vermillon, en pixels d'une image de 720 de haut autour du point touché. */
  private courbe(): [number, number][] {
    const c = this.l.camera, asp = c.aspect * 720, px = (v: THREE.Vector3): [number, number] => { v.project(c); return [(v.x + 1) / 2 * asp, (1 - v.y) / 2 * 720]; }, s = this.cote;
    if (this.genre === 'fleche' && this.vise && this.vol) { const z = (d: number) => px(this.vol!.position.clone().addScaledVector(this.vise!.d, d * this.vise!.long)), a = z(-2.3), b = z(-1.1), d = z(0.1); return [[a[0], a[1] - 6], [b[0], b[1] - 46], [d[0], d[1] - 2]]; }
    const o = this.pv?.os.get('Spine1') || this.v.obj, [x, y] = px(o.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, this.pv ? 0 : 1.1, 0)));
    const T = this.fiche.trait || (this.genre === 'kanabo' ? [[-330, -165], [20, -75], [330, -235]] : [[-215, 60], [60, 110], [390, -150]]);
    return T.map(([u, v]) => [x + u * s, y + v]);
  }
  /** Dessine l'image de cet instant. */
  dessiner(r: THREE.WebGLRenderer) {
    const { e, l } = { e: this.etat, l: this.l }, c = l.camera, acteurs = [this.a.obj, this.v.obj, ...(this.vol ? [this.vol] : [])], caches: THREE.Object3D[] = [];
    if (e.cam) { const D = c.position.distanceTo(this.milieu); l.figures.children.forEach(o => { if (acteurs.includes(o as THREE.Group) || !o.visible) return; const x = o.position.clone().sub(this.v.to).setY(0); if (o.position.distanceTo(c.position) < D + 0.9 || this.scene === 'galop' && Math.abs(x.dot(this.flanc)) < 1.2 || o.position.distanceTo(this.milieu) < 1.3) { o.visible = false; caches.push(o); } }); }
    const R: Rendu = { flou: e.flou || 0, sol: e.sol || [0, 0], vig: e.vig || 0, encre: e.encre || 0, trait: e.trait || 0, clair: l.nuit && e.cam ? 1.35 : 1, courbe: e.encre ? this.courbe() : null };
    this.image.dessiner(r, l.scene, c, e.cam ? R : null, acteurs, this.trait3d.visible ? this.trait3d : null, this.milieu);
    caches.forEach(o => { o.visible = true; });
  }
  /** Rend la scène au jeu : caméra, repères, flèche. `passe` : le joueur a cliqué, les bruits à venir se taisent. */
  finir(passe: boolean) {
    if (passe) this.taire?.();
    const c = this.l.camera, d = this.depart; c.fov = d.fov; c.near = d.near; c.position.copy(d.p); c.quaternion.copy(d.q); c.updateProjectionMatrix(); c.updateMatrixWorld();
    this.vu.forEach(x => { x.o.visible = x.v; }); this.vu = []; if (this.vol) this.l.figures.remove(this.vol); this.l.scene.remove(this.trait3d); this.trait3d.geometry.dispose(); this.trait3d.material.dispose(); this.image.vider(); this.monture?.rendre();
    this.a.obj.position.copy(this.a.to); this.fig(this.a).rotation.y = this.dir;
    if (passe || !this.repos) this.v.obj.visible = false;
  }
  /** Vers où regarde le vainqueur après son coup. */
  get cap() { return this.dir; }
}

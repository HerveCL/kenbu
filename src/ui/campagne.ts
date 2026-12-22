/* Kenbu – écrans de la campagne : carte ancienne qui se peint à l'encre, bilan de bataille, camp, haltes, fin.
 * Choix d'Hervé le 21/12/2026 (maquettes dans kenbu/campagne-carte/maquette/ du dossier du projet) : gravure à la plume sur papier washi,
 * le brouillard est le papier vierge, routes par les vallées et les côtes, sceaux 勝 / 敗, camp et bilan en « registre sur papier ».
 * Les règles restent dans src/engine/campaign.ts : ce fichier ne fait qu'afficher et appeler le moteur. */
import './campagne.css';
import * as C from '../engine/campaign';
import { jourEtape, saisonDu, SAISONS } from '../engine/temps';
import * as H from '../engine/histoire';
import { CARACTERES, STYLE_TEXTE } from '../engine/clans';
import * as S from '../engine/board';
import type { Campaign, MapNode, Member } from '../engine/campaign';
import type { ClanEntry, CombatReport, Game, TerrainKey, WeaponKey } from '../engine/board';
import { terrainPicto } from './statPictos';
import { rankIcon, banIcon, bannieres } from './pictos';
import { GOAL, GOAL_ALT, GOAL_BONUS } from './objectif';
import { portraitHtml } from './portraits';
import { jouer, type Bruit } from './son';
import { heureProvince, type Heure } from './heures';
import { weaponPicto } from './weaponArt';
import { weaponImg } from './weaponImages';
import ROUTES_DATA from './carteRoutes.json';
import imgCarte from '../assets/campagne/carte.webp';
import imgPapier from '../assets/campagne/papier.webp';
import imgBataille from '../assets/campagne/bataille.webp';
import imgElite from '../assets/campagne/elite.webp';
import imgVillage from '../assets/campagne/village.webp';
import imgSanctuaire from '../assets/campagne/sanctuaire.webp';
import imgChateau from '../assets/campagne/chateau.webp';
import imgRose from '../assets/campagne/rose.webp';
import imgEchelle from '../assets/campagne/echelle.webp';
import imgCartouche from '../assets/campagne/cartouche.webp';
import imgVictoire from '../assets/campagne/sceau-victoire.webp';
import imgDefaite from '../assets/campagne/sceau-defaite.webp';
import imgEtendard from '../assets/campagne/etendard.webp';
import imgKit from '../assets/campagne/kit.webp';

// ---------- textes (rassemblés pour les traductions à venir) ----------
const KANJI: Record<string, string> = { Harima: '播磨', Settsu: '摂津', Kii: '紀伊', Ise: '伊勢', 'Ōmi': '近江', Echizen: '越前', 'Etchū': '越中', 'Kōzuke': '上野', Mikawa: '三河', Hida: '飛騨', Shinano: '信濃', Kai: '甲斐', Suruga: '駿河', Sagami: '相模', Musashi: '武蔵', Echigo: '越後', Shimotsuke: '下野', Tamba: '丹波', Kazusa: '上総', Izu: '伊豆' };
const KIND: Record<C.NodeKind, string> = { bataille: 'Bataille', elite: 'Camp retranché', village: 'Village', sanctuaire: 'Sanctuaire', chateau: 'Château' };
const KIND_KJ: Record<C.NodeKind, string> = { bataille: '戦', elite: '砦', village: '村', sanctuaire: '社', chateau: '城' };
const RELIEF: Record<C.Relief, string> = { plaine: 'Plaine', montagne: 'Collines', foret: 'Bambouseraies', delta: 'Marais' };
const SOL: Record<C.Relief, TerrainKey> = { plaine: 'plaine', montagne: 'colline', foret: 'bambou', delta: 'riziere' };
const VIG: Record<C.NodeKind, string> = { bataille: imgBataille, elite: imgElite, village: imgVillage, sanctuaire: imgSanctuaire, chateau: imgChateau };
const WOUND_SHORT: Record<S.WoundKey, string> = { bras: 'bras', jambe: 'jambe', cotes: 'côtes', oeil: 'œil', cicatrice: 'cicatrice' };
const TITLE = 'Le père trahi'; // plus de « La marche sur Ōmi » : le château reste secret (Hervé, 22/12/2026)

/** Espaces insécables devant « ; : ? ! » : un signe seul en début de ligne se voyait dans les textes de l'histoire. */
const fr = (s: string) => s.replace(/ ([;:?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;
const POS = ROUTES_DATA.pos as unknown as Record<string, [number, number]>;
const ROUTES = ROUTES_DATA.routes as unknown as Record<string, [number, number][]>;
/** Chemin dessiné entre deux provinces (calculé d'avance par tools/campagne/routes.py : vallées et côtes, jamais la mer). */
function route(a: string, b: string): [number, number][] {
  const r = ROUTES[a + '|' + b]; if (r) return r;
  const v = ROUTES[b + '|' + a]; return v ? v.slice().reverse() : [POS[a], POS[b]];
}
/** Dimensions de la carte de référence (positions en pixels de l'image d'origine, 1344 × 756). */
const MW = 1344, MH = 756;
/** Hauteur du bandeau du bas sur PC, gardée libre sous la carte. */
const BAND_PC = 176;

// ---------- sauvegarde ----------
export const CAMP_KEY = 'kenbu.campagne.v1';
const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* stockage indisponible */ } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* idem */ } },
};
export function readCampaign(): Campaign | null {
  try { const c = JSON.parse(store.get(CAMP_KEY) || 'null') as Campaign | null; return c && c.version === 1 && c.status === 'en_cours' ? C.repair(c) : null; } catch { return null; }
}

// ---------- état ----------
export interface CampHost {
  /** Lance la partie d'une bataille (placement de ton clan puis jeu). */
  playBattle(g: Game, entries: ClanEntry[], ai: S.AiLevel, heure: Heure): void;
  /** Retour à l'écran d'accueil, avec un message si quelque chose n'a pas marché. */
  home(note?: string): void;
}
type Screen = 'prologue' | 'enquete' | 'carte' | 'arrivee' | 'bilan' | 'camp' | 'sanctuaire' | 'fin';
/** Bataille prête à lancer, montrée d'abord par la fenêtre d'arrivée (null : halte au village ou au sanctuaire). */
let arrival: Game | null = null;
let host: CampHost, c: Campaign | null = null, screen: Screen = 'carte', selId: number | null = null, legendOpen = false;
let pending: (ReturnType<typeof C.outcome> & { before: Member[] }) | null = null;
let msg = '', armOpen: number | null = null, recruitWpn: Record<'soldat' | 'cavalier', WeaponKey> = { soldat: 'katana', cavalier: 'katana' }, sanctMsg = '';
const root = () => document.getElementById('campagne')!;
const save = () => { if (c) { if (c.status === 'en_cours') store.set(CAMP_KEY, JSON.stringify(c)); else store.del(CAMP_KEY); } };

export function initCampaign(h: CampHost) {
  host = h;
  const el = root();
  el.addEventListener('click', onClick);
  addEventListener('resize', () => { if (marche) marche(); else if (!el.hidden) show(); });
}
export const active = () => !!c && !root().hidden;
export const current = () => c;
/** Nouvelle campagne à partir du clan composé (6 bannières au plus, un daimyō au moins). */
export function startCampaign(clan: ClanEntry[], mode: 'normal' | 'honneur', ai: S.AiLevel) {
  c = C.newCampaign({ seed: (Date.now() % 99991) + 1, mode, ai, clan });
  c.log.push('Ton clan prend les armes en Mikawa.');
  save(); selId = null; screen = 'prologue'; show(); jouer('C1', { dans: 200 });
}
/** Reprend la campagne sauvegardée ; une bataille interrompue reprend à son début. */
export function resumeCampaign() {
  c = readCampaign(); if (!c) return;
  try {
    if (c.current) { launch(C.battle(c)); return; }
    screen = c.rest?.kind === 'sanctuaire' && !c.rest.used ? 'sanctuaire' : 'carte'; selId = null; show(); jouer('C1', { dans: 200 });
  } catch (e) { // jamais d'écran vide sans explication : retour à l'accueil, la sauvegarde n'est pas touchée
    console.error(e); c = null; root().hidden = true;
    host.home('Cette campagne n\'a pas pu être reprise. Elle reste sauvegardée : signale-le pour qu\'on la répare.');
  }
}
/** Fin d'une bataille de campagne : bilan (rien n'est appliqué tant qu'on ne continue pas). */
export function battleOver(g: Game, reports: CombatReport[]) {
  if (!c || !c.current) return;
  pending = { ...C.outcome(c, g, reports), before: JSON.parse(JSON.stringify(c.clan)) };
  screen = 'bilan'; show();
  jouer('C5', { dans: 350 }); if (pending.members.length < pending.before.length) jouer('C19', { dans: 1100 });
}
function launch(g: Game) {
  if (!c) return;
  save();
  const entries = g.units.filter(u => u.owner === 0).map(u => ({ type: u.type, weapon: u.weapon, name: u.name, portrait: u.portrait, xp: u.xp, wounds: u.wounds, cid: u.cid, kit: u.kit }));
  g.units = g.units.filter(u => u.owner !== 0);
  root().hidden = true; const id = c.current!.node, n = c.nodes.find(x => x.id === id)!;
  host.playBattle(g, entries, c.ai, heureProvince(c.seed, n.step, n.id));
}
function show() { const el = root(); el.hidden = false; el.innerHTML = ''; el.className = 'campagne ' + screen + (narrow() ? ' tel' : ''); draw(); }
export function hideCampaign() { if (marche) couper(); root().hidden = true; }
const narrow = () => innerWidth < 900 || innerHeight > innerWidth;

function draw() {
  if (!c) return;
  if (screen === 'carte') return drawMap();
  if (screen === 'prologue') return drawPrologue();
  if (screen === 'enquete') return drawEnquete();
  if (screen === 'arrivee') return drawArrival();
  if (screen === 'bilan') return drawBilan();
  if (screen === 'camp') return drawCamp();
  if (screen === 'sanctuaire') return drawSanctuary();
  drawEnd();
}

// ---------- carte ----------
type St = 'victoire' | 'defaite' | 'halte' | 'choix' | 'but' | 'vu';
function mapStates() {
  const cc = c!, out = new Map<number, St>();
  cc.path.forEach(id => out.set(id, cc.results[id] || (cc.current?.node === id ? 'choix' : 'halte')));
  C.choices(cc).forEach(n => out.set(n.id, 'choix'));
  C.visible(cc).forEach(n => { if (!out.has(n.id)) out.set(n.id, n.kind === 'chateau' ? 'but' : 'vu'); });
  return out;
}
/** Longueur d'une route : 0,55 km par pixel de la carte d'origine (Ōmi–Suruga ≈ 240 km). */
const KM_PX = 0.55;
const kmRoute = (a: string, b: string) => route(a, b).reduce((s, p, i, r) => (i ? s + Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) * KM_PX : 0), 0);
/** Jour où le clan est arrivé à la k-ième province de sa marche. */
const jourDe = (k: number) => (k <= 0 ? 1 : jourEtape(k, C.stepsOf(c!), kmRoute(nodeOf(c!.path[k - 1]).province, nodeOf(c!.path[k]).province)));
/** Province où se tient le clan : la dernière atteinte, ou celle du départ. */
const ici = () => nodeOf(c!.path.length ? c!.path[c!.path.length - 1] : c!.nodes.find(n => n.step === 0)!.id);
/** Avant la première bataille : le clan est déjà en Mikawa, un clic sur la province lance le combat (Hervé, 22/12/2026). */
const depart = () => !c!.path.length;
const nodeOf = (id: number) => c!.nodes.find(n => n.id === id)!;
/** Ce qui attend dans une province reste caché jusqu'à l'arrivée (Hervé, 21/12/2026 : garder le suspense), sauf le château, les provinces traversées et la rumeur du sanctuaire. */
const known = (n: MapNode) => (n.step === 0 && !narrow()) || n.kind === 'chateau' || c!.path.includes(n.id) || !!c!.scout;
function links(states: Map<number, St>) {
  const cc = c!, out: { a: MapNode; b: MapNode; kind: 'marche' | 'choix' | 'vu' }[] = [];
  for (let i = 1; i < cc.path.length; i++) out.push({ a: nodeOf(cc.path[i - 1]), b: nodeOf(cc.path[i]), kind: 'marche' });
  const last = cc.path.length ? nodeOf(cc.path[cc.path.length - 1]) : null;
  if (last) C.choices(cc).forEach(n => out.push({ a: last, b: n, kind: 'choix' }));
  // rumeur du sanctuaire : routes d'une étape plus loin, à peine esquissées
  C.choices(cc).forEach(n => n.next.forEach(id => { if (states.get(id) === 'vu') out.push({ a: n, b: nodeOf(id), kind: 'vu' }); }));
  return out;
}
interface View { k: number; x: number; y: number; w: number; h: number }
function viewFor(w: number, h: number, states: Map<number, St>, tel: boolean): View {
  const cover = Math.max(w / MW, h / MH);
  // PC : toute la carte au-dessus du bandeau du bas (aucune province cachée dessous), le papier vierge remplit le reste de l'écran
  if (!tel) { const k = Math.min(cover, (h - BAND_PC - 36) / MH); return { k, x: (MW - w / k) / 2, y: -36 / k, w, h }; }
  // téléphone : recentré sur la marche du clan (choix d'Hervé), sans jamais montrer le bord de la feuille
  const pts = [...states.entries()].filter(([, s]) => s !== 'but').map(([id]) => POS[nodeOf(id).province]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  // marge en pixels d'écran autour des provinces : vignette, nom et zone à toucher restent dans l'écran
  const mx = 64, my = 70, bw = Math.max(1, Math.max(...xs) - Math.min(...xs)), bh = Math.max(1, Math.max(...ys) - Math.min(...ys));
  const k = Math.min((w - 2 * mx) / bw, (h - 2 * my) / bh, 1.2);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const vw = w / k, vh = h / k;
  // la vue reste sur la feuille quand elle est plus petite qu'elle ; sinon, le papier vierge remplit les bords
  const fit = (c: number, v: number, M: number) => (v < M ? Math.min(M - v, Math.max(0, c - v / 2)) : c - v / 2);
  // une province près du bord de la feuille (Kazusa, Shimotsuke) garde aussi sa marge : la zone à toucher ne sort pas de l'écran
  const keep = (o: number, v: number, lo: number, hi: number, m: number) => Math.min(lo - m, Math.max(hi + m - v, o));
  return { k, x: keep(fit(cx, vw, MW), vw, Math.min(...xs), Math.max(...xs), mx / k), y: keep(fit(cy, vh, MH), vh, Math.min(...ys), Math.max(...ys), my / k), w, h };
}
const imgCache: Record<string, Promise<HTMLImageElement>> = {};
const loadImg = (src: string) => (imgCache[src] ||= new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(i); i.src = src; }));
/** Pré-charge les deux grandes images (carte et papier) pendant qu'on compose le clan. */
export function preloadCampaign() { loadImg(imgCarte); loadImg(imgPapier); }

let paintNo = 0;
/** Peint la carte : le papier vierge, puis la gravure à travers un masque de taches d'encre au bord effiloché (le brouillard, c'est le papier). */
async function paint(cv: HTMLCanvasElement, v: View, states: Map<number, St>, ls: ReturnType<typeof links>) {
  const no = ++paintNo;
  const [paper, map] = await Promise.all([loadImg(imgPapier), loadImg(imgCarte)]);
  if (no !== paintNo) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(v.w * dpr); cv.height = Math.round(v.h * dpr);
  const g = cv.getContext('2d')!;
  // papier vierge sur tout l'écran, puis la gravure à sa place
  const pk = Math.max(v.w / MW, v.h / MH), pw = MW * pk, ph = MH * pk;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.drawImage(paper, (v.w - pw) / 2, (v.h - ph) / 2, pw, ph);
  g.setTransform(dpr * v.k, 0, 0, dpr * v.k, -v.x * v.k * dpr, -v.y * v.k * dpr);
  let s = 11 + c!.seed % 97; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const QW = 672, QH = 378, m = document.createElement('canvas'); m.width = QW; m.height = QH;
  const mg = m.getContext('2d')!; mg.scale(QW / MW, QH / MH);
  const blob = (x: number, y: number, r: number, a: number) => { mg.fillStyle = `rgba(255,255,255,${a})`; for (let i = 0; i < 26; i++) { const an = rnd() * 6.28, d = rnd() * r * 0.55, rr = r * (0.35 + rnd() * 0.45); mg.beginPath(); mg.arc(x + Math.cos(an) * d, y + Math.sin(an) * d * 0.8, rr, 0, 6.28); mg.fill(); } };
  const REV: Record<St, number> = { victoire: 100, defaite: 95, halte: 95, choix: 85, vu: 70, but: 70 };
  states.forEach((st, id) => { const [x, y] = POS[nodeOf(id).province]; blob(x, y, REV[st], st === 'vu' ? 0.5 : 1); });
  ls.forEach(l => route(l.a.province, l.b.province).forEach(([x, y], i) => { if (i % 2 === 0) blob(x, y, 40, l.kind === 'vu' ? 0.45 : 0.9); }));
  // bord effiloché : flou, bruit à deux échelles, seuil doux
  const m2 = document.createElement('canvas'); m2.width = QW; m2.height = QH; const g2 = m2.getContext('2d')!;
  g2.filter = 'blur(9px)'; g2.drawImage(m, 0, 0); g2.filter = 'none';
  const noise = (w: number, h: number) => { const n = document.createElement('canvas'); n.width = w; n.height = h; const gn = n.getContext('2d')!, d = gn.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const val = rnd() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = val; d.data[i + 3] = 255; } gn.putImageData(d, 0, 0); return n; };
  const n2 = document.createElement('canvas'); n2.width = QW; n2.height = QH; const gn2 = n2.getContext('2d')!;
  gn2.drawImage(noise(84, 48), 0, 0, QW, QH); gn2.globalAlpha = 0.45; gn2.drawImage(noise(336, 189), 0, 0, QW, QH);
  const md = g2.getImageData(0, 0, QW, QH), nn = gn2.getImageData(0, 0, QW, QH).data;
  const edge = g2.createImageData(QW, QH);
  for (let i = 0; i < md.data.length; i += 4) {
    const a = md.data[i + 3] / 255, n = nn[i] / 255;
    let val = a * 1.1 + (n - 0.5) * 0.55; val = Math.min(1, Math.max(0, (val - 0.38) / 0.2)); val = val * val * (3 - 2 * val);
    const al = val * Math.min(1, a * 1.6);
    md.data[i] = md.data[i + 1] = md.data[i + 2] = 255; md.data[i + 3] = al * 255;
    const e = Math.max(0, 1 - Math.abs(al - 0.35) / 0.35); edge.data[i] = 70; edge.data[i + 1] = 60; edge.data[i + 2] = 50; edge.data[i + 3] = e * 46;
  }
  g2.putImageData(md, 0, 0);
  const lay = document.createElement('canvas'); lay.width = map.naturalWidth || MW; lay.height = map.naturalHeight || MH; const gl = lay.getContext('2d')!;
  gl.drawImage(map, 0, 0); gl.globalCompositeOperation = 'destination-in'; gl.drawImage(m2, 0, 0, lay.width, lay.height);
  g.drawImage(lay, 0, 0, MW, MH);
  // liseré gris très léger là où le dessin s'arrête
  const ec = document.createElement('canvas'); ec.width = QW; ec.height = QH; ec.getContext('2d')!.putImageData(edge, 0, 0);
  g.globalCompositeOperation = 'multiply'; g.filter = 'blur(1.5px)'; g.drawImage(ec, 0, 0, MW, MH); g.filter = 'none'; g.globalCompositeOperation = 'source-over';
  cv.dataset.painted = '1';
}

function drawMap() {
  const cc = c!, el = root(), tel = narrow();
  const states = mapStates(), ls = links(states), opts = C.choices(cc);
  if (selId === null || !opts.some(n => n.id === selId)) selId = opts[0]?.id ?? null;
  const sel = selId !== null ? nodeOf(selId) : null;
  const bandH = tel ? 300 : 0, W = innerWidth, H = innerHeight - bandH;
  const v = viewFor(W, H, states, tel);
  const X = (x: number) => (x - v.x) * v.k, Y = (y: number) => (y - v.y) * v.k;
  const sc = tel ? 0.55 : Math.min(1.25, Math.max(0.8, v.k / 1.43)), vw = 150 * sc, fs = 22 * sc * (tel ? 1.15 : 1);
  let svg = '', imgs = '';
  // éclaircies de papier sous les vignettes, pour qu'elles se lisent sur la gravure
  states.forEach((st, id) => { if (st === 'victoire' || st === 'defaite') return; const [x, y] = POS[nodeOf(id).province]; svg += `<ellipse cx="${X(x)}" cy="${Y(y) - vw * 0.2}" rx="${vw * 0.62}" ry="${vw * 0.42}" fill="#efe8d6" opacity="${st === 'vu' ? 0.45 : 0.8}" filter="url(#cclear)"/>`; });
  // routes : la marche du clan en pointillés rouges, les prochaines en tirets, les aperçues en pointillés ; le trait s'arrête avant un sceau
  ls.forEach(l => {
    const raw = route(l.a.province, l.b.province).map(([x, y]) => [X(x), Y(y)]);
    const gap = (n: MapNode) => (['victoire', 'defaite'].includes(states.get(n.id) || '') ? 34 * sc : 0);
    const [ax, ay] = [X(POS[l.a.province][0]), Y(POS[l.a.province][1])], [bx, by] = [X(POS[l.b.province][0]), Y(POS[l.b.province][1])];
    const pts = raw.filter(([x, y]) => Math.hypot(x - ax, y - ay) >= gap(l.a) && Math.hypot(x - bx, y - by) >= gap(l.b));
    if (pts.length < 2) return;
    let d = 'M' + pts[0].map(n => n.toFixed(1)).join(',');
    for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`; }
    // marche du clan en pointillés rouges sur la route (Hervé, 21/12/2026 : ni trait plein ni cercle) ; la route du choix sélectionné en pointillés rouges plus pâles
    const dots = (cls: string) => `<path class="${cls}" d="${d}" stroke-width="${6.5 * sc}" stroke-dasharray="0.1 ${13 * sc}"/>`;
    if (l.kind === 'marche') svg += dots('r-marche');
    else if (l.kind === 'choix' && sel && l.b.id === sel.id) svg += dots('r-sel');
    else svg += `<path class="r-${l.kind}" d="${d}" stroke-width="${(l.kind === 'choix' ? 3 : 2) * sc}" stroke-dasharray="${l.kind === 'choix' ? `${12 * sc} ${9 * sc}` : `${3 * sc} ${9 * sc}`}"/>`;
  });
  const label = (n: MapNode, dy: number, op = 1) => { const x = X(POS[n.province][0]), y = Y(POS[n.province][1]) + dy;
    return `<g opacity="${op}" filter="url(#chalo)"><text class="lb" x="${x}" y="${y}" font-size="${fs * 1.15}">${esc(n.province)}</text><text class="lbk" x="${x}" y="${y + fs}" font-size="${fs * 0.8}">${KANJI[n.province] || ''}</text></g>`; };
  const pic = (src: string, x: number, y: number, w: number, op = 1, cls = '') => `<img class="ob ${cls}" src="${src}" alt="" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px;opacity:${op}">`;
  const hits: string[] = [];
  states.forEach((st, id) => {
    const n = nodeOf(id), x = X(POS[n.province][0]), y = Y(POS[n.province][1]);
    if (st === 'victoire') { imgs += pic(VIG[n.kind], x - vw / 2, y - vw * 0.5, vw, 0.5) + pic(imgVictoire, x - 23 * sc, y - 23 * sc, 46 * sc, 1, 'seal'); svg += label(n, 52 * sc); }
    else if (st === 'defaite') { imgs += pic(VIG[n.kind], x - vw / 2, y - vw * 0.5, vw, 0.5) + pic(imgDefaite, x - 23 * sc, y - 23 * sc, 46 * sc, 1, 'seal'); svg += label(n, 52 * sc); }
    else if (st === 'halte') { imgs += pic(VIG[n.kind], x - vw / 2, y - vw * 0.62, vw); svg += label(n, 40 * sc); }
    else if (st === 'vu' && !known(n)) { svg += unknownMark(x, y - vw * 0.2, vw * 0.8, 0.5); svg += label(n, 30 * sc, 0.55); }
    else if (st === 'vu') { imgs += pic(VIG[n.kind], x - vw * 0.4, y - vw * 0.5, vw * 0.8, 0.45); svg += label(n, 30 * sc, 0.55); }
    else if (st === 'choix') { if (known(n)) imgs += pic(VIG[n.kind], x - vw / 2, y - vw * 0.6, vw); else svg += unknownMark(x, y - vw * 0.22, vw); svg += label(n, 40 * sc); hits.push(`<button class="hit" data-node="${id}" aria-label="${esc(n.province)}${known(n) ? ', ' + KIND[n.kind] : ''}" style="left:${x - vw * 0.6}px;top:${y - vw * 0.7}px;width:${vw * 1.2}px;height:${vw * 1.05}px"></button>`); }
    else { imgs += pic(VIG[n.kind], x - vw * 0.55, y - vw * 0.75, vw * 1.1); svg += label(n, 40 * sc); }
  });
  // étendard planté là où se tient le clan (Hervé, 22/12/2026) ; pendant la marche, `marcher` le fait avancer
  const cl = ici(), pied: [number, number] = [X(POS[cl.province][0]), Y(POS[cl.province][1])], eh = 128 * sc;
  const flag = tel ? '' : etendard(pied[0] + (depart() ? vw * 0.3 : 30 * sc), pied[1] + 4 * sc, eh);
  vue = { X, Y, sc, W, eh };
  const steps = C.stepsOf(cc), jour = jourDe(cc.path.length - 1), sais = saisonDu(jour);
  // le rouleau : date, et les étapes rangées par saison
  const saisons = SAISONS.map(s => `<div class="${s === sais ? 'n' : s.jour < sais.jour ? 'd' : ''}"><b title="${s.nom}">${s.kanji}</b><span class="dots">${Array.from({ length: steps }, (_, i) => i).filter(i => saisonDu(jourEtape(i, steps)) === s).map(i => `<i class="${i < cc.step ? 'd' : i === cc.step ? 'n' : ''}"></i>`).join('')}</span></div>`).join('');
  const memo = cc.memorial.map(m => `<div class="mf">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 46)}<div class="n">${esc(m.name)}<small>${S.TYPES[m.type].name} · tombé en ${esc(m.province)}</small></div></div>`).join('');
  const ex = (src: string) => `<img src="${src}" alt="">`;
  const line = (cls: string) => `<svg width="40" height="12" aria-hidden="true"><path class="${cls}" d="M2,6 H38"/></svg>`;
  // écran PC peu haut (portable) : rouleau, légende, rose et chronique rapetissent avec la carte, pour ne cacher aucune province
  const ui = tel ? 1 : Math.min(1, Math.max(0.7, innerHeight / 1000));
  el.style.setProperty('--ui', String(ui));
  const kmW = 80 / KM_PX * v.k / ui;
  const legend = `<div class="leg" id="cleg"><h5>Légende</h5><div class="lgrid"><div>
    <div class="li"><span class="ic">${ex(imgVictoire)}</span>Victoire</div><div class="li"><span class="ic">${ex(imgDefaite)}</span>Défaite</div>
    <div class="li"><span class="ic">${line('l-marche')}</span>Marche du clan</div><div class="li"><span class="ic">${line('l-choix')}</span>Prochaines routes</div><div class="li"><span class="ic">${line('l-vu')}</span>Route aperçue</div></div>
    <div>${(['bataille', 'elite', 'village', 'sanctuaire', 'chateau'] as C.NodeKind[]).map(k => `<div class="li"><span class="ic v">${ex(VIG[k])}</span>${KIND[k]}</div>`).join('')}</div></div>
    <div class="km" style="width:${kmW.toFixed(0)}px"><span>0</span><span>40</span><span>80 km</span></div><img class="bam" src="${imgEchelle}" alt="" style="width:${kmW.toFixed(0)}px"></div>`;
  const memoBox = memo ? `<div class="mem"><h5><b>戦死者</b>Morts au combat</h5>${memo}</div>` : '';
  const cart = tel ? '' : `<div class="cart"><img src="${imgCartouche}" alt=""><div class="ct"><div class="t1">${TITLE}</div><div class="t2"><b>Jour ${jour}</b> · ${sais.nom}</div><div class="sais" aria-label="étape ${Math.min(cc.step + 1, steps)} sur ${steps}">${saisons}</div></div></div>`;
  const chron = tel ? '' : `<div class="chron"><h4>Chronique</h4>${cc.log.slice(ui < 0.85 ? -2 : -4).map((l, i, a) => `<div class="${i === a.length - 1 ? 'last' : ''}">${esc(l)}</div>`).join('')}</div>`;
  const top = `<div class="ctop"><button class="cbtn" data-act="home" title="Retour à l'accueil (la campagne est sauvegardée)">‹ Accueil</button>${tel ? '' : `<button class="cbtn" data-act="enquete" title="Relire l'histoire et les indices">Enquête</button>`}${tel ? `<div class="cpill"><b>Étape ${Math.min(cc.step + 1, steps)} sur ${steps}</b></div>` : ''}<span class="cmode">${tel ? (cc.mode === 'honneur' ? 'Honneur' : 'Normal') : cc.mode === 'honneur' ? 'Mode Honneur' : 'Mode Normal'}</span></div>`;
  el.innerHTML = `<div class="cstage" style="width:${W}px;height:${H}px"><canvas class="cmapcv" style="width:${W}px;height:${H}px"></canvas>
    <svg class="cov" width="${W}" height="${H}"><defs><filter id="cbrush" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="${4 * sc + 1}"/></filter>
    <filter id="cclear" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
    <filter id="chalo"><feMorphology in="SourceAlpha" operator="dilate" radius="2.2"/><feGaussianBlur stdDeviation="2.4"/><feColorMatrix values="0 0 0 0 .94 0 0 0 0 .91 0 0 0 0 .84 0 0 0 .9 0"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>${svg}</svg>
    ${imgs}${flag}${hits.join('')}${cart}${tel ? '' : memoBox}
    ${tel ? `<button class="rose tel" data-act="legend" aria-label="Légende et morts au combat"><img src="${imgRose}" alt=""></button>${legendOpen ? `<div class="legsheet">${legend}${memoBox}</div>` : ''}` : `<img class="rose" src="${imgRose}" alt="">${legend}`}
    ${chron}</div>${top}${mapBand(sel, tel)}${msg ? `<div class="cmsg" role="alert">${esc(msg)}</div>` : ''}`;
  msg = '';
  // la légende et la rose restent au-dessus du bandeau, même quand sa fiche prend plus de lignes
  if (!tel) { const b = el.querySelector<HTMLElement>('.cband'); if (b) el.style.setProperty('--band', `${b.offsetHeight + 14}px`); }
  paint(el.querySelector('canvas')!, v, states, ls);
}
/** Étendard du clan : le pied de la hampe est posé en (x, y). */
const HAMPE = 0.137, RATIO = 148 / 400;
const etendard = (x: number, y: number, h: number) => `<img class="etendard" src="${imgEtendard}" alt="Ton clan est ici" style="left:${(x - h * RATIO * HAMPE).toFixed(1)}px;top:${(y - h).toFixed(1)}px;height:${h.toFixed(1)}px">`;
let vue: { X(x: number): number; Y(y: number): number; sc: number; W: number; eh: number } | null = null;
/** Marche en cours : la fin saute à l'arrivée. */
let marche: (() => void) | null = null;
/** Arrête la marche sans ouvrir l'arrivée (retour à l'accueil). */
let couper = () => { marche = null; };
/** L'étendard suit la route, les jours défilent à côté de lui, les saisons passent (choix C d'Hervé, 22/12/2026). Un clic ou une touche passe à l'arrivée. */
function marcher(a: MapNode, b: MapNode, j0: number, j1: number, fin: () => void) {
  const el = root(), st = el.querySelector<HTMLElement>('.cstage'), fl = el.querySelector<HTMLElement>('.etendard'), v = vue;
  if (!st || !fl || !v || narrow() || (window as { kenbuFast?: boolean }).kenbuFast || matchMedia('(prefers-reduced-motion: reduce)').matches) { fin(); return; }
  const pts = route(a.province, b.province).map(([x, y]) => [v.X(x), v.Y(y)]), cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1], ms = Math.min(4600, Math.max(3000, L * 9)), w = v.eh * RATIO;
  el.classList.add('marche');
  const trace = document.createElementNS('http://www.w3.org/2000/svg', 'path'); trace.setAttribute('class', 'r-marche'); trace.setAttribute('stroke-width', String(6.5 * v.sc)); trace.setAttribute('stroke-dasharray', `0.1 ${13 * v.sc}`);
  el.querySelector('.cov')!.append(trace);
  const cpt = document.createElement('div'); cpt.className = 'jours'; cpt.setAttribute('aria-hidden', 'true'); cpt.innerHTML = '<b></b><span><i></i><em></em></span>'; st.append(cpt);
  const num = cpt.querySelector('b')!, kj = cpt.querySelector('i')!, nom = cpt.querySelector('em')!;
  let raf = 0, t0 = 0, jour = -1, sai = '';
  couper = () => { marche = null; cancelAnimationFrame(raf); removeEventListener('keydown', touche); el.classList.remove('marche'); };
  const fini = () => { if (marche !== fini) return; couper(); fin(); };
  const touche = (e: KeyboardEvent) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); fini(); } };
  marche = fini; addEventListener('keydown', touche);
  const pas = (t: number) => {
    if (marche !== fini) return;
    t0 ||= t; const k = Math.min(1, (t - t0) / ms), u = k < 0.12 ? k * k / 0.24 / 0.88 : k > 0.88 ? 1 - (1 - k) ** 2 / 0.24 / 0.88 : (k - 0.06) / 0.88, d = u * L; // part et s'arrête en douceur
    let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
    const f = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]), x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f;
    trace.setAttribute('d', 'M' + [...pts.slice(0, i), [x, y]].map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L'));
    fl.style.left = `${x - w * HAMPE}px`; fl.style.top = `${y - v.eh}px`;
    const n = Math.round(j0 + (j1 - j0) * u); if (n !== jour) { jour = n; num.textContent = 'Jour ' + n; }
    const s = saisonDu(n); if (s.key !== sai) { if (sai) { cpt.classList.remove('passe'); void cpt.offsetWidth; cpt.classList.add('passe'); } sai = s.key; kj.textContent = s.kanji; nom.textContent = s.nom; }
    const gauche = x + w + 170 > v.W; cpt.style.left = `${gauche ? x - w * HAMPE - 12 : x + w + 6}px`; cpt.style.top = `${Math.max(8, y - v.eh)}px`; cpt.classList.toggle('g', gauche);
    if (k < 1) raf = requestAnimationFrame(pas); else setTimeout(fini, 450);
  };
  raf = requestAnimationFrame(pas);
}
/** Province inconnue : un cercle d'encre et un point d'interrogation, à la place de la vignette du lieu. */
function unknownMark(x: number, y: number, w: number, op = 1) {
  const r = w * 0.3;
  return `<g class="unk" opacity="${op}"><circle cx="${x}" cy="${y}" r="${r}" stroke-width="${Math.max(1.5, w / 60)}" stroke-dasharray="${w / 18} ${w / 30}"/><text x="${x}" y="${y + r * 0.42}" font-size="${r * 1.25}">?</text></g>`;
}
function enemyLine(n: MapNode) {
  const cc = c!; if (!C.isFight(n.kind)) return '';
  const army = C.enemyClan(cc, n);
  // troupes regroupées par type (« 2 Kiba-musha, 3 Ashigaru ») pour tenir sur une ligne
  const types = (['roi', 'cavalier', 'soldat'] as const).map(t => [t, army.filter(e => e.type === t).length] as const).filter(([, k]) => k > 0);
  const detail = cc.scout ? ' : ' + types.map(([t, k]) => `${k} ${S.TYPES[t].name}`).join(', ') : '';
  return `Clan ${esc(n.clan)}, ${bannieres(C.enemyPoints(n, C.stepsOf(cc)))}${esc(detail)}`;
}
function reward(n: MapNode) {
  if (n.kind === 'village') return 'Soins à moitié prix';
  if (n.kind === 'sanctuaire') return 'Une rencontre au sanctuaire';
  const m = n.kind === 'elite' ? 2 : 1;
  return `${C.GAINS.victoire * m} koku + ${C.GAINS.ennemi * m} par ennemi vaincu`;
}
const terrain = (n: MapNode) => `${narrow() ? '' : terrainPicto(SOL[n.relief], 20)}${RELIEF[n.relief]}`;
/** Deux routes au choix, en tirets comme sur la carte : le signe de la consigne, à part des informations (Hervé, 22/12/2026). */
const ROUTE = '<svg viewBox="0 0 30 20" width="30" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 10h5M12 8l4-2M20 4.4l4-1M12 12l4 2M20 15.6l4 1"/></svg>';
function mapBand(sel: MapNode | null, tel: boolean) {
  const cc = c!;
  const pts = cc.clan.map(m => `<div class="pt${m.cid === cc.lord ? ' lord' : ''}">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, tel ? 44 : 54)}${m.wounds.length ? `<span class="w">${m.wounds.length > 1 ? m.wounds.length + ' bless.' : capF(WOUND_SHORT[m.wounds[0]])}</span>` : ''}<div class="nm">${esc(m.name)}${m.cid === cc.lord ? ' ★' : ''}</div><div class="rk">${S.TYPES[m.type].name}</div></div>`).join('');
  const kn = !!sel && known(sel);
  // fiche de la province en lignes « intitulé : valeur », sans pastilles (Hervé, 21/12/2026 : les pastilles se touchaient)
  const fact = (k: string, v: string) => v ? `<dt>${k}</dt><dd>${v}</dd>` : '';
  const ban = tel ? '' : fact('Ton clan', `${banIcon(14)} ${bannieres(C.clanPoints(cc))} sur ${C.nextCap(cc)} permises`);
  const chips = !sel ? '' : kn ? fact('Lieu', `${KIND_KJ[sel.kind]} ${KIND[sel.kind]}`) + (C.isFight(sel.kind) ? fact('Terrain', terrain(sel)) : '') + fact('Objectif', sel.goal ? GOAL[sel.goal].name : '') + fact('Ennemi', enemyLine(sel)) + fact(C.isFight(sel.kind) ? 'Butin' : 'Halte', reward(sel)) + ban
    : fact('Terrain', terrain(sel)) + (tel ? fact('Lieu', '<i>inconnu : tu le découvriras en arrivant</i>') : ban);
  const prov = sel ? `<div class="prov"><h3>${esc(sel.province)} <small>${KANJI[sel.province] || ''}</small></h3><dl class="pfacts">${chips}</dl>
    ${tel ? '' : `${depart() ? '<p class="geste">Ton clan est ici. Clique sur Mikawa pour livrer bataille.</p>' : C.choices(cc).length > 1 ? `<p class="geste">${ROUTE}Clique sur une autre province pour changer de route.</p>` : ''}`}</div>` : '<div class="prov"><h3>Fin de la route</h3></div>';
  const res = `<div class="res">Koku <b>${cc.koku}</b><br>Kits de soin <b>${cc.kits}</b></div>`;
  const go = sel ? `<button class="go" data-act="go">${depart() && !tel ? 'Livrer bataille' : `${!kn || C.isFight(sel.kind) ? 'Marcher sur' : 'Aller à'} ${esc(sel.province)}`}</button>` : '';
  return tel ? `<div class="cband">${prov}<div class="clan">${pts}</div><div class="row">${res}<button class="camp" data-act="camp">Camp</button>${go}</div></div>`
    : `<div class="cband"><div class="clan">${pts}</div><div class="sep"></div>${prov}<div class="sep"></div>${res}<button class="camp" data-act="camp">Camp</button>${go}</div>`;
}
/** « koku » en toutes lettres sur PC, abrégé sur téléphone. */
const kk = () => (narrow() ? 'k' : 'koku');
const capF = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- registre sur papier : bilan, camp, sanctuaire, fin ----------
const stars = (lv: number) => '★'.repeat(lv) + '☆'.repeat(Math.max(0, 4 - lv));
const lvOf = (m: { xp: number }) => S.level(m.xp);
function sheet(inner: string) { root().innerHTML = `<div class="sheetbg" style="background-image:url(${imgPapier})"></div><div class="sheet" style="background-image:url(${imgPapier})">${inner}</div>${msg ? `<div class="cmsg" role="alert">${esc(msg)}</div>` : ''}`; msg = ''; }
const typeTag = (t: S.UnitType) => `<span class="ty">${rankIcon(t, 12)} ${S.TYPES[t].name}</span>`;
const LEVEL_GAIN = ['', '', '+2 PV', '+1 ATT', '+1 DÉF'];

function drawBilan() {
  const cc = c!, o = pending!, n = nodeOf(cc.current!.node);
  const kills = o.kills, mult = n.kind === 'elite' ? 2 : 1;
  // butin en liste, comme un livre de comptes, avec son total (Hervé, 21/12/2026 : les cases côte à côte n'étaient pas claires)
  const line = (l: string, v: string, cls = '') => `<div class="ln ${cls}"><span>${l}</span><b>${v}</b></div>`;
  const loot = (o.won ? line(n.kind === 'elite' ? 'Victoire sur un camp retranché' : 'Victoire', `+${C.GAINS.victoire * mult} koku`)
      + line(`${plural(kills, 'ennemi')} vaincu${kills > 1 ? 's' : ''} × ${C.GAINS.ennemi * mult} koku`, `+${C.GAINS.ennemi * mult * kills} koku`)
      + (o.goal && n.goal ? line(`Objectif rempli : ${GOAL[n.goal].name.toLowerCase()}`, `+${C.OBJECTIVE_KOKU} koku`) : '')
    : line('Défaite, retraite', `+${C.GAINS.defaite} koku`))
    + line('Butin de la bataille', `+${o.koku} koku`, 'sum')
    + line('Trésor du clan', `${cc.koku} → <em>${cc.koku + o.koku}</em> koku`, 'tot')
    + line('Kits de soin', `${Math.min(C.MAX_KITS, o.kits)} / ${C.MAX_KITS}`, 'kits');
  const cards = o.before.map(b => {
    const after = o.members.find(m => m.cid === b.cid), dead = !after, wnd = o.wounded.find(w => w.name === b.name);
    const m = after || b, gain = after ? after.xp - b.xp : 0, up = after && lvOf(after) > lvOf(b) ? `Niveau ${lvOf(after)} : ${LEVEL_GAIN[lvOf(after)]}` : '';
    let ev: string;
    if (dead) ev = `Mort au combat en ${esc(n.province)}.`;
    else if (wnd) ev = `Tombé au combat, relevé par ses compagnons.`;
    else ev = 'A survécu au combat.';
    const tag = dead ? '<span class="tag dead">† Mort</span>' : wnd ? '<span class="tag saved">Relevé, blessé</span>' : '<span class="tag ok">Indemne</span>';
    const W = wnd ? S.WOUNDS[wnd.wound] : null;
    return `<div class="card${dead ? ' fall' : ''}">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, narrow() ? 72 : 104)}<span class="nm">${esc(m.name)}${dead ? ' <span class="cross">†</span>' : ''}${b.cid === cc.lord ? ' <span class="lordst">★</span>' : ''}</span>${typeTag(m.type)}
      ${tag}<div class="ev"><span class="evt">${ev}</span>${gain ? ` <b>+${gain} XP</b>` : ''}</div>${up ? `<span class="up">${up}</span>` : ''}${W ? `<div class="wd2"><b>Blessure : ${esc(W.name.toLowerCase())}</b><span>${esc(capF(W.effect))}</span></div>` : ''}</div>`;
  }).join('');
  const end = o.lordDead ? `<p class="grave">Ton seigneur est tombé : la campagne s'achève.</p>` : !o.members.length ? `<p class="grave">Ton clan est anéanti : la campagne s'achève.</p>` : '';
  const btns = o.canRetry ? `<button class="btn" data-act="retry">Recommencer la bataille</button><button class="btn main" data-act="accept">Accepter la défaite</button>`
    : `<button class="btn main" data-act="accept">${o.lordDead || !o.members.length || n.kind === 'chateau' ? 'Voir la fin de la campagne' : 'Aller au camp'}</button>`;
  sheet(`<div class="res"><img class="sealbig" src="${o.won ? imgVictoire : imgDefaite}" alt="${o.won ? 'Victoire' : 'Défaite'}"><div><h1>${o.won ? 'Victoire' : 'Défaite'} en ${esc(n.province)}</h1><p>${o.won ? (o.goal ? (n.goal === 'col' ? 'Le col est à toi, l\'ennemi se retire.' : 'Ton seigneur est passé.') : `Le clan ${esc(n.clan)} est vaincu.`) : `Le clan ${esc(n.clan)} tient la province.`} Étape ${n.step + 1} sur ${C.stepsOf(cc)}.${o.canRetry ? ' Mode Normal : tu peux recommencer cette bataille une fois, ton clan comme avant.' : ''}</p></div></div>
    <div class="bil"><div class="ledger"><h2>Butin</h2>${loot}</div><div class="bclan"><h2>Ton clan après la bataille <small>PV remis au maximum</small></h2><div class="cards">${cards}</div>${end}</div></div>
    <div class="foot"><span class="ped">${o.dead.length ? esc(o.dead.map(d => d.name).join(', ')) + (o.dead.length > 1 ? ' rejoignent' : ' rejoint') + ' la liste des morts au combat, sur la carte.' : ''}</span><span class="fb">${btns}</span></div>`);
}

/** Ce qui vient de changer après la bataille, surligné au camp jusqu'au retour à la carte (Hervé, 22/12/2026 : on entendait l'étoile gagnée sans la voir). */
let neuf: { xp: Map<number, { gain: number; monte: boolean }>; blesse: Map<number, S.WoundKey>; koku: number; vu: boolean } | null = null;
const NEUF = () => 'neuf' + (neuf && !neuf.vu ? ' joue' : ''); // le surlignage ne se dessine qu'une fois, puis reste
function noteNeuf(o: NonNullable<typeof pending>) {
  neuf = { xp: new Map(), blesse: new Map(), koku: o.koku, vu: false };
  for (const m of o.members) { const b = o.before.find(x => x.cid === m.cid); if (b && m.xp > b.xp) neuf.xp.set(m.cid, { gain: m.xp - b.xp, monte: lvOf(m) > lvOf(b) }); }
  for (const w of o.wounded) { const m = o.members.find(x => x.name === w.name); if (m) neuf.blesse.set(m.cid, w.wound); }
}
function niveau(m: C.Member) {
  const lv = lvOf(m), n = neuf?.xp.get(m.cid);
  const st = n?.monte ? `${'★'.repeat(lv - 1)}<b class="etoile">★</b>` : stars(lv);
  return `<div class="lv"><span${n?.monte ? ` class="${NEUF()} monte"` : ''}>Niveau ${lv} <span class="st">${st}</span></span>${n?.monte ? '' : ' · '}<span class="lxp">${m.xp} XP${n ? ` <em class="${NEUF()}">${n.monte ? LEVEL_GAIN[lv] : '+' + n.gain}</em>` : ''}</span></div>`;
}
function drawCamp() {
  const cc = c!, village = cc.rest?.kind === 'village' && !cc.current, where = cc.path.length ? nodeOf(cc.path[cc.path.length - 1]).province : 'Mikawa';
  const pts = C.clanPoints(cc), cap = C.nextCap(cc), hp = C.healPrice(cc), free = cap - pts;
  const rows = cc.clan.map(m => {
    const wd = m.wounds.map(w => `<span class="wd"><span${neuf?.blesse.get(m.cid) === w ? ` class="${NEUF()}"` : ''}>${S.WOUNDS[w].name} : ${S.WOUNDS[w].effect}</span></span>`).join('') || '<span class="none">Aucune blessure</span>';
    const heals = [...new Set(m.wounds)].filter(w => w !== 'cicatrice').map(w => `<button class="btn" data-act="heal" data-cid="${m.cid}" data-w="${w}" ${cc.koku < hp ? 'disabled' : ''}>${capF(WOUND_SHORT[w])} <span class="p">${hp} ${kk()}</span></button>`).join('');
    // quatre colonnes fixes, toujours dans le même ordre : soins, arme, promotion, renvoi (Hervé, 21/12/2026 : les boutons changeaient de place d'une ligne à l'autre)
    const dash = (t = '—') => `<span class="na">${t}</span>`;
    const promo = m.type !== 'cavalier' ? dash() : lvOf(m) < C.PROMO_LEVEL ? `<button class="btn" disabled title="Niveau ${C.PROMO_LEVEL} nécessaire">Niv. ${C.PROMO_LEVEL} requis</button>`
      : `<button class="btn" data-act="promote" data-cid="${m.cid}" ${cc.koku < C.PRICES.promotion || pts + 1 > cap ? 'disabled' : ''} title="${pts + 1 > cap ? 'Il faut 1 bannière libre' : 'Devient daimyō'}">Daimyō <span class="p">${C.PRICES.promotion} ${kk()}</span></button>`;
    const arms = armOpen === m.cid ? `<div class="wpick">${S.WEAPON_KEYS.map(k => `<button class="wc ${m.weapon === k ? 'on' : ''}" data-act="rearm" data-cid="${m.cid}" data-wpn="${k}" title="${S.WEAPONS[k].name}" ${m.weapon !== k && cc.koku < C.PRICES.arme ? 'disabled' : ''}>${weaponPicto(k, 22)}</button>`).join('')}</div>` : '';
    return `<div class="row"><div class="pt">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, narrow() ? 48 : 58)}</div>
      <div class="who"><span class="nm">${esc(m.name)}${m.cid === cc.lord ? ' <span class="lordst" title="Seigneur">★</span>' : ''}</span>${typeTag(m.type)}${niveau(m)}</div>
      <div class="arm">${weaponImg(m.weapon, S.WEAPONS[m.weapon].name, 'carm')}<span>${S.WEAPONS[m.weapon].name}</span></div>
      <div class="wds">${wd}</div>
      <div class="sl">${heals || dash()}</div>
      <div class="sl"><button class="btn" data-act="arms" data-cid="${m.cid}">Changer <span class="p">${C.PRICES.arme} ${kk()}</span></button></div>
      <div class="sl">${promo}</div>
      <div class="sl">${m.cid === cc.lord ? dash('Seigneur') : `<button class="btn" data-act="dismiss" data-cid="${m.cid}">Renvoyer</button>`}</div>${arms}</div>`;
  }).join('');
  const freeRow = free > 0 ? `<div class="row free">${bannieres(free)} libre${free > 1 ? 's' : ''} : tu peux recruter pour la prochaine bataille</div>` : '';
  // une recrue = son type et son arme, choisis ensemble ; les armes ne se choisissent que si la recrue est possible (Hervé, 21/12/2026)
  const shop = (t: 'soldat' | 'cavalier') => { const room = pts + S.TYPES[t].cost <= cap, rich = cc.koku >= C.PRICES[t], ok = room && rich;
    const why = !room ? `Pas de place : il faut ${bannieres(S.TYPES[t].cost)} libre${S.TYPES[t].cost > 1 ? 's' : ''}` : !rich ? `Il te manque ${C.PRICES[t] - cc.koku} koku` : `Niveau 1, ${bannieres(S.TYPES[t].cost)}. Choisis son arme :`;
    return `<div class="it rec${ok ? '' : ' off'}"><div class="t"><b>${rankIcon(t, 12)} ${S.TYPES[t].name}</b><span>${why}</span>
      ${ok ? `<div class="rw">${S.WEAPON_KEYS.map(k => `<button class="wc ${recruitWpn[t] === k ? 'on' : ''}" data-act="rwpn" data-type="${t}" data-wpn="${k}" title="${S.WEAPONS[k].name}">${weaponPicto(k, 18)}</button>`).join('')}<em>${S.WEAPONS[recruitWpn[t]].name}</em></div>` : ''}</div>
      <button class="btn" data-act="recruit" data-type="${t}" ${ok ? '' : 'disabled'}>Recruter <span class="p">${C.PRICES[t]} ${kk()}</span></button></div>`; };
  const atSanct = cc.rest?.kind === 'sanctuaire' && !cc.rest.used;
  sheet(`<div class="head"><h1>${village ? `Le village de ${esc(where)} <span class="kj">村</span>` : `Le camp de ${esc(where)} <span class="kj">陣</span>`}</h1><div class="koku"><span>Koku <b>${cc.koku}</b>${neuf?.koku ? ` <em class="${NEUF()}">+${neuf.koku}</em>` : ''}</span><span>Kits de soin <b>${cc.kits}</b> / ${C.MAX_KITS}</span></div></div>
    <div class="cols"><div class="clan"><h2>Ton clan <span class="bancount${pts >= cap ? ' full' : ''}">${banIcon(22)}<b>${pts} / ${cap}</b> bannières${free > 0 ? `<em>${bannieres(free)} libre${free > 1 ? 's' : ''}</em>` : ''}</span></h2><div class="row hd"><span></span><span></span><span>Arme</span><span>Blessures</span><span>Soigner</span><span>Nouvelle arme</span><span>Promouvoir</span><span>Renvoyer</span></div>${rows}${freeRow}</div>
    <div class="shop"><h2>Recruter et s'équiper</h2>
      <p class="ptsinfo">${PTS_TXT(cap)}</p>
      ${shop('soldat')}${shop('cavalier')}
      <div class="it"><img class="kit" src="${imgKit}" alt=""><div class="t"><b>Kit de soin</b><span>+3 PV dans l'arène, à la place d'attaquer. ${C.MAX_KITS} au plus.</span></div><button class="btn" data-act="kit" ${cc.kits >= C.MAX_KITS || cc.koku < C.PRICES.kit ? 'disabled' : ''}>Acheter <span class="p">${C.PRICES.kit} ${kk()}</span></button></div>
      <p class="ped">${village ? `Au village, les soins coûtent ${C.PRICES.soinVillage} koku au lieu de ${C.PRICES.soin}. ` : ''}Les blessures restent jusqu'aux soins. ${narrow() ? 'k = koku.' : ''}</p></div></div>
    <div class="foot"><span class="ped"></span>${atSanct ? '<button class="btn main" data-act="sanct">Retour au sanctuaire</button>' : '<button class="btn main" data-act="map">Retour à la carte</button>'}</div>`);
  if (neuf) neuf.vu = true;
}

/** Caractère du clan ennemi : ses troupes et sa manière de se battre (choix d'Hervé, 22/12/2026). */
const habitudes = (n: MapNode) => `Ce clan ${CARACTERES[n.clan!].texte}. ${STYLE_TEXTE[CARACTERES[n.clan!].style]}`;
const ARRIVE: Record<C.NodeKind, (n: MapNode) => string> = {
  bataille: n => `Le clan ${esc(n.clan)} tient la province et range son armée face à la tienne.`,
  elite: n => `Le clan ${esc(n.clan)} s'est retranché ici avec ses meilleurs guerriers : un combat plus dur, mais un butin doublé.`,
  village: () => 'Un village paisible t\'accueille. Ses guérisseurs soignent tes blessés à moitié prix, et tu peux recruter au camp.',
  sanctuaire: () => 'Un sanctuaire au bord de la route. Quelqu\'un t\'y attend.',
  chateau: n => `Le château d'Ōmi se dresse devant toi. Le clan ${esc(n.clan)} y livre sa dernière bataille.`,
};
/** Fenêtre d'arrivée dans une province : ce qui t'attend, l'armée ennemie et le butin espéré. */
// ---------- histoire « Le père trahi » (choix d'Hervé le 22/12/2026) ----------
function drawPrologue() {
  sheet(`<div class="arr hist"><img class="vig" src="${VIG.chateau}" alt=""><div class="txt"><div class="kind">Prologue</div><h1>${H.TITRE}</h1>${H.prologue(c!).map(t => `<p>${esc(fr(t))}</p>`).join('')}</div></div>
    <div class="foot"><span class="ped"></span><button class="btn main" data-act="map">Se mettre en marche</button></div>`);
}
/** Ce que le joueur sait déjà, à relire depuis la carte. */
function drawEnquete() {
  const e = H.enquete(c!);
  const sus = e.suspects.map(({ key, innocente }) => { const s = H.SUSPECTS[key]; return `<li class="${innocente ? 'inn' : ''}"><b>${esc(s.name)}</b><span>${esc(capF(s.role))}. ${esc(capF(s.trait))}.</span>${innocente ? '<em>Innocent</em>' : ''}</li>`; }).join('');
  sheet(`<div class="enq"><h1>${H.TITRE}</h1><div class="cols2"><div><h2>Ce qui s'est passé</h2>${H.prologue(c!).slice(0, 2).map(t => `<p>${esc(fr(t))}</p>`).join('')}
    <h2>Suspects</h2>${sus ? `<ul class="sus">${sus}</ul>` : '<p>Tu ne connais encore aucun nom.</p>'}</div>
    <div><h2>Indices</h2>${e.indices.length ? `<ol class="ind">${e.indices.map(i => `<li><b>${esc(i.province)}</b>${esc(fr(i.texte))}</li>`).join('')}</ol>` : '<p>Aucun indice pour l\'instant. Tu en trouveras en chemin, de province en province.</p>'}</div></div></div>
    <div class="foot"><span class="ped"></span><button class="btn main" data-act="map">Retour à la carte</button></div>`);
}
function drawArrival() {
  const cc = c!, n = nodeOf(cc.path[cc.path.length - 1]), fight = C.isFight(n.kind);
  const army = fight ? C.enemyClan(cc, n) : [];
  const foes = army.map(e => `<span class="foe">${rankIcon(e.type, 12)} ${S.TYPES[e.type].name}</span>`).join('');
  const m = n.kind === 'elite' ? 2 : 1, story = n.kind === 'chateau' ? H.AU_CHATEAU : H.indiceEtape(cc, n.step);
  sheet(`<div class="arr"><img class="vig" src="${VIG[n.kind]}" alt=""><div class="txt">
    <div class="kind"><span class="kj">${KIND_KJ[n.kind]}</span>${KIND[n.kind]}</div>
    <h1>Arrivée en ${esc(n.province)} <span class="kj">${KANJI[n.province] || ''}</span></h1>
    <p>${ARRIVE[n.kind](n)}</p>
    ${story ? `<div class="indice"><h2>${n.kind === 'chateau' ? 'Le traître' : 'Indice'}</h2><p>${esc(fr(story))}</p></div>` : ''}
    ${n.goal ? `<div class="goal"><span class="flag">${GOAL[n.goal].kanji}</span><div><h2>Objectif : ${GOAL[n.goal].name}</h2><p>${GOAL[n.goal].long} ${GOAL_ALT}</p></div></div>` : ''}
    ${fight ? `<div class="facts"><div><b>Terrain</b><span>${RELIEF[n.relief]}</span></div><div><b>Armée ennemie</b><span>${bannieres(C.enemyPoints(n, C.stepsOf(cc)))} : ${foes}</span></div><div class="hab"><b>Ses habitudes</b><span>${esc(fr(habitudes(n)))}</span></div><div><b>Butin si tu gagnes</b><span>${C.GAINS.victoire * m} koku + ${C.GAINS.ennemi * m} par ennemi vaincu${n.goal ? '<br>' + GOAL_BONUS : ''}</span></div></div>` : ''}
  </div></div>
  <div class="foot"><span class="ped"></span><button class="btn main" data-act="arrive">${fight ? 'Au combat' : n.kind === 'village' ? 'Entrer au village' : 'Entrer au sanctuaire'}</button></div>`);
}

const SANCT: Record<C.SanctuaryEvent, { t: string; p: string; yes: string }> = {
  offrande: { t: 'Les moines du sanctuaire', p: `Les moines bénissent ta cause et t'offrent ${C.OFFERING} koku pour la route.`, yes: 'Accepter l\'offrande' },
  ronin: { t: 'Un rōnin au sanctuaire', p: `Un samouraï sans maître, kiba-musha de niveau 2, propose de rejoindre ton clan pour ${C.RONIN_PRICE} koku.`, yes: `Engager le rōnin (${C.RONIN_PRICE} koku)` },
  rumeur: { t: 'Une rumeur au sanctuaire', p: 'Un pèlerin a vu les armées en marche. Il te dit qui t\'attend à la prochaine bataille, et la route au-delà.', yes: 'Écouter la rumeur' },
};
/** Chaque pion porte des bannières (« points » avant le 21/12/2026), et le clan a un plafond pour la prochaine bataille : explication commune au camp et au sanctuaire (Hervé, 21/12/2026 : « de quel point s'agit-il ? »). */
const PTS_TXT = (cap: number) => `Prochaine bataille : ${cap} bannières au plus. ${banIcon(13)} Daimyō ${S.TYPES.roi.cost} · kiba-musha ${S.TYPES.cavalier.cost} · ashigaru ${S.TYPES.soldat.cost}.`;
function drawSanctuary() {
  const cc = c!, r = cc.rest!, n = nodeOf(r.node), e = SANCT[r.event || 'offrande'];
  const pts = C.clanPoints(cc), cap = C.nextCap(cc), free = cap - pts, need = S.TYPES.cavalier.cost;
  let block = '', can = true;
  if (r.event === 'ronin' && !r.used) {
    const room = free >= need, rich = cc.koku >= C.RONIN_PRICE; can = room && rich;
    const clan = cc.clan.map(m => `<span class="sp">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 34)}<b>${banIcon(10)} ${S.TYPES[m.type].cost}</b></span>`).join('');
    block = `<div class="ptsbox"><div class="gauge">${clan}<span class="sp ronin${room ? '' : ' no'}"><span class="q">?</span><b>${banIcon(10)} ${need}</b></span></div>
      <p><b>Ton clan : ${pts} / ${cap} bannières</b>, ${free > 0 ? `${bannieres(free)} libre${free > 1 ? 's' : ''}` : 'aucune bannière libre'}. Le rōnin en porte ${need}.</p><p class="ptsinfo">${PTS_TXT(cap)}</p>
      ${!room ? `<p class="no">Pas assez de place : renvoie un pion au camp pour lui faire de la place, ou poursuis ta route.</p>` : !rich ? `<p class="no">Il te manque ${C.RONIN_PRICE - cc.koku} koku.</p>` : ''}</div>`;
  }
  const btns = r.used ? '<button class="btn main" data-act="map">Reprendre la route</button>'
    : `<button class="btn" data-act="sanctNo">Poursuivre sans s'arrêter</button>${r.event === 'ronin' && free < need ? '<button class="btn" data-act="camp">Faire de la place au camp</button>' : ''}<button class="btn main" data-act="sanctYes" ${can ? '' : 'disabled'}>${e.yes}</button>`;
  sheet(`<div class="head"><h1>Le sanctuaire de ${esc(n.province)} <span class="kj">社</span></h1><div class="koku"><span>Koku <b>${cc.koku}</b></span></div></div>
    <div class="halte"><img class="vig" src="${imgSanctuaire}" alt=""><div><h2>${e.t}</h2><p>${e.p}</p>${block}${sanctMsg ? `<p class="said">${esc(sanctMsg)}</p>` : ''}</div></div>
    <div class="foot"><span class="ped"></span><span class="fb">${btns}</span></div>`);
}

function drawEnd() {
  const cc = c!, won = cc.status === 'gagnee';
  const memo = cc.memorial.map(m => `<div class="mf">${portraitHtml({ owner: 0, type: m.type, portrait: m.portrait, name: m.name }, 52)}<div class="n">${esc(m.name)}<small>${S.TYPES[m.type].name} · tombé en ${esc(m.province)}</small></div></div>`).join('');
  const wins = Object.values(cc.results).filter(r => r === 'victoire').length, defs = Object.values(cc.results).filter(r => r === 'defaite').length;
  sheet(`<div class="res"><img class="sealbig" src="${won ? imgVictoire : imgDefaite}" alt=""><div><h1>${won ? 'Ōmi est à toi' : 'La campagne s\'achève'}</h1><p>${won ? `Le château du clan ${esc(cc.nodes.find(x => x.kind === 'chateau')!.clan)} est pris. Ton seigneur règne sur Ōmi.` : esc(cc.lostWhy || '')}</p></div></div>
    <p class="epi">${esc(fr(H.epilogue(cc)))}</p>
    <div class="loot"><span class="c">Victoires <b>${wins}</b></span><span class="c">Défaites <b>${defs}</b></span><span class="c">Koku <b>${cc.koku}</b></span><span class="c">Mode <b>${cc.mode === 'honneur' ? 'Honneur' : 'Normal'}</b></span></div>
    <h2>Chronique</h2><ol class="chronfin">${cc.log.map(l => `<li>${esc(l)}</li>`).join('')}</ol>
    ${memo ? `<h2>Morts au combat <small>戦死者</small></h2><div class="memfin">${memo}</div>` : ''}
    <div class="foot"><span class="ped"></span><button class="btn main" data-act="end">Retour à l'accueil</button></div>`);
}

// ---------- actions ----------
function act(fn: () => void, son?: Bruit) { try { fn(); if (son) jouer(son); } catch (e) { msg = (e as Error).message; jouer('B4'); } save(); show(); }
/** Son de l'arrivée dans une province, après le bruit de la marche. */
const SON_ARRIVEE: Record<C.NodeKind, Bruit> = { bataille: 'C6', elite: 'C7', village: 'C8', sanctuaire: 'C9', chateau: 'C10' };
function onClick(e: Event) {
  if (marche) { marche(); return; }
  const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b || b.disabled || !c) return;
  const d = b.dataset, cc = c, cid = d.cid ? +d.cid : 0;
  if (d.node && depart() && !narrow()) { d.act = 'go'; selId = +d.node; }
  else if (d.node) { selId = +d.node; jouer('C3'); show(); return; }
  switch (d.act) {
    case 'home': save(); root().hidden = true; host.home(); return;
    case 'legend': jouer('B5'); legendOpen = !legendOpen; show(); return;
    case 'enquete': jouer('B5'); screen = 'enquete'; show(); return;
    case 'camp': jouer('C11'); armOpen = null; screen = 'camp'; show(); return;
    case 'map': jouer('C1'); armOpen = null; neuf = null; screen = 'carte'; save(); show(); return;
    case 'go': {
      if (selId === null) return;
      let g: Game | null = null;
      try { g = C.enter(cc, selId); } catch (err) { msg = (err as Error).message; show(); return; }
      // fenêtre d'arrivée : on découvre ici ce qui attend dans la province (Hervé, 21/12/2026)
      arrival = g; sanctMsg = ''; save();
      const n = cc.path.length, b2 = nodeOf(cc.path[n - 1]);
      const arrive = (dans: number) => { screen = 'arrivee'; show(); jouer(SON_ARRIVEE[b2.kind], { dans }); };
      if (n < 2) { arrive(300); return; } // déjà sur place : pas de marche
      jouer('C4'); let tot = true; // la marche se joue sur la carte encore affichée, puis la fenêtre d'arrivée s'ouvre
      marcher(nodeOf(cc.path[n - 2]), b2, jourDe(n - 2), jourDe(n - 1), () => arrive(tot ? 1300 : 200)); tot = false; return;
    }
    case 'arrive': {
      const g = arrival; arrival = null;
      if (g) { jouer('B2'); launch(g); return; }
      jouer('C11');
      screen = cc.rest?.kind === 'sanctuaire' ? 'sanctuaire' : 'camp'; save(); show(); return;
    }
    case 'retry': { const g = C.retry(cc); pending = null; launch(g); return; }
    case 'accept': noteNeuf(pending!); C.accept(cc, pending!); jouer(cc.status === 'gagnee' ? 'C21' : cc.status === 'perdue' ? 'C20' : 'C12'); pending = null; screen = cc.status === 'en_cours' ? 'camp' : 'fin'; save(); show(); return;
    case 'heal': act(() => C.heal(cc, cid, d.w as S.WoundKey), 'C14'); return;
    case 'arms': jouer('B1'); armOpen = armOpen === cid ? null : cid; show(); return;
    case 'rearm': act(() => { C.rearm(cc, cid, d.wpn as WeaponKey); armOpen = null; }, 'C15'); return;
    case 'promote': act(() => C.promote(cc, cid), 'C17'); return;
    case 'dismiss': { const m = cc.clan.find(x => x.cid === cid); if (m && confirmDismiss(b, m.name)) act(() => C.dismiss(cc, cid), 'C18'); return; }
    case 'rwpn': jouer('B7'); recruitWpn[d.type as 'soldat' | 'cavalier'] = d.wpn as WeaponKey; show(); return;
    case 'sanct': armOpen = null; screen = 'sanctuaire'; show(); return;
    case 'recruit': act(() => { const t = d.type as 'soldat' | 'cavalier'; const m = C.recruit(cc, t, recruitWpn[t]); cc.log.push(m.name + ' rejoint ton clan.'); }, 'C16'); return;
    case 'kit': act(() => C.buyKit(cc), 'C13'); return;
    case 'sanctYes': act(() => { sanctMsg = C.sanctuary(cc, true); cc.log.push(sanctMsg); }, cc.rest?.event === 'offrande' ? 'C12' : cc.rest?.event === 'ronin' ? 'C16' : undefined); return;
    case 'sanctNo': act(() => { sanctMsg = C.sanctuary(cc, false); }); return;
    case 'end': store.del(CAMP_KEY); c = null; root().hidden = true; host.home(); return;
  }
}
/** Renvoyer un pion demande un second clic (bouton qui change de texte), sans fenêtre du navigateur. */
function confirmDismiss(b: HTMLButtonElement, name: string) {
  if (b.dataset.sure) return true;
  b.dataset.sure = '1'; b.textContent = `Renvoyer ${name} ? Clique encore`; b.classList.add('sure');
  return false;
}

/** Pour les tests de bout en bout : état de la campagne et écran affiché. */
export const campDebug = { provinces: C.PROVINCES.map(p => p.name), get c() { return c; }, get screen() { return screen; }, get hidden() { return root().hidden; }, goto(s: Screen) { screen = s; show(); } };

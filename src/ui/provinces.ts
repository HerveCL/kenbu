/* Kenbu – carte des « Trois provinces » (maquette acceptée par Hervé, 24/12/2026) : la carte ancienne, chaque terre lavée à la couleur du clan qui la tient ;
 * une province prise passe au rouge des Hishi. Les règles restent dans src/engine/campaign.ts. */
import { phraseClan } from './armeTexte';
import './provinces.css';
import * as C from '../engine/campaign';
import { CARACTERES } from '../engine/clans';
import type { TerrainKey } from '../engine/board';
import { emblemeDe } from './bandeau';
import { aspectDe, BLASONS, ZONE } from './blason';
import { chevIcon, kokuIcon } from './pictos';
import { terrainPicto } from './statPictos';

type P = [number, number];
/** Contours simplifiés et place du nom, en pixels de l'image de la carte (2000 × 1125). */
export const TERRES: Record<string, { bord: P[]; nom: P }> = {
  Mikawa: { bord: [[868, 650], [905, 600], [1000, 575], [1100, 598], [1132, 690], [1127, 766], [1040, 764], [960, 770], [892, 782], [925, 752], [975, 742], [930, 722], [880, 730], [858, 690]], nom: [1000, 668] },
  Suruga: { bord: [[1140, 610], [1225, 560], [1320, 585], [1395, 640], [1360, 680], [1310, 710], [1266, 783], [1200, 772], [1134, 768], [1140, 690]], nom: [1262, 668] },
  Shinano: { bord: [[1035, 345], [1085, 250], [1180, 205], [1285, 235], [1330, 330], [1300, 425], [1245, 520], [1195, 560], [1115, 590], [1055, 520], [1075, 430]], nom: [1182, 385] },
  Ise: { bord: [[778, 668], [726, 745], [785, 798], [848, 812], [835, 862], [758, 846], [672, 826], [628, 760], [660, 690], [715, 650]], nom: [722, 745] },
};
const IMG = { w: 2000, h: 1125 }, /** partie montrée, au-dessus du bandeau */ VUE = { x: 330, y: 128, w: 1455, h: 733 }, BANDEAU = 112;
/** Échelle et décalage pour un écran donné : les quatre terres toujours entières au-dessus du bandeau. */
export function cadrage(W: number, H: number) {
  const k = Math.min(W / VUE.w, (H - BANDEAU) / VUE.h);
  return { k, x: VUE.x - (W / k - VUE.w) / 2, y: VUE.y };
}
export const lisse = (p: P[]) => {
  const m = (a: P, b: P) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`, at = (i: number) => p[i % p.length];
  return `M${m(at(0), at(1))}${p.map((_, i) => `Q${at(i + 1).map(n => n.toFixed(1)).join(' ')} ${m(at(i + 1), at(i + 2))}`).join('')}Z`;
};
const RECOLTE = (n: number) => (n > 10 ? 'Très riche' : n > 7 ? 'Bonne' : 'Modeste');

export function provincesHtml(c: C.Campaign, sel: C.MapNode | null, W: number, H: number, o: { carte: string; papier: string; terrain: Record<C.Relief, [TerrainKey, string]> }) {
  const v = cadrage(W, H), X = ([x, y]: P): P => [(x - v.x) * v.k, (y - v.y) * v.k];
  const pris = new Set(C.prises(c).map(n => n.province));
  const lui = (p: string) => (p === C.START_PROVINCE || pris.has(p) ? null : C.CONQUETE.find(t => t.province === p)!.clan);
  const libre = (p: string) => c.nodes.find(n => n.province === p && !pris.has(p));
  const terres = Object.entries(TERRES).map(([p, t]) => {
    const clan = lui(p), b = clan ? BLASONS[aspectDe(clan)] : null, fond = b ? b.zone : ZONE[0], clair = clan === 'Yukishiro', d = lisse(t.bord.map(X)), n = libre(p);
    return `<g class="terre${n && n.id === sel?.id ? ' on' : ''}" ${n ? `data-node="${n.id}"` : ''} filter="url(#pbord)"><path class="lavis${clair ? ' neige' : ''}" d="${d}" fill="${fond}"/><path class="trait" d="${d}" stroke="${b?.cerne && clair ? b.cerne : fond}"/></g>`;
  }).join('');
  const noms = Object.entries(TERRES).map(([p, t]) => {
    const [x, y] = X(t.nom), clan = lui(p), n = libre(p), koku = C.recolteDe(p), on = !!n && n.id === sel?.id;
    const dedans = `<b>${emblemeDe(clan ? aspectDe(clan) : null)}${p}</b><span>${koku ? `${n ? '' : '+'}${koku} ${kokuIcon(15)}` : 'Ta terre'}</span>`, st = `style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px"`;
    return n ? `<button class="pnom${on ? ' on' : ''}" ${st} data-node="${n.id}" aria-pressed="${on}" aria-label="${p}, tenue par le clan ${clan}, récolte de ${koku} koku">${dedans}</button>` : `<div class="pnom" ${st}>${dedans}</div>`;
  }).join('');
  const fait = (k: string, val: string) => `<div class="pf"><small>${k}</small><span>${val}</span></div>`;
  let fiche = '';
  if (sel) {
    const [t, mot] = o.terrain[sel.relief], koku = C.recolteDe(sel.province);
    fiche = `<div class="pf pq"><b>${emblemeDe(aspectDe(sel.clan))}${sel.province}</b><span>Clan ${sel.clan}</span></div>${fait('Terrain', terrainPicto(t, 20) + mot)}${fait('Récolte', `${RECOLTE(koku)}, ${koku} ${kokuIcon(15)}`)}${fait('Ses habitudes', `Il ${CARACTERES[sel.clan!].texte}. ${phraseClan(sel.clan)}`)}`;
  }
  return `<div class="pcarte"><img class="pimg" src="${o.carte}" alt="" style="left:${(-v.x * v.k).toFixed(1)}px;top:${(-v.y * v.k).toFixed(1)}px;width:${(IMG.w * v.k).toFixed(1)}px;height:${(IMG.h * v.k).toFixed(1)}px"><div class="pvoile" style="background-image:url(${o.papier})"></div>
    <svg class="pterres" width="${W}" height="${H}"><defs><filter id="pbord" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="4" seed="4"/><feDisplacementMap in="SourceGraphic" scale="${(20 * v.k).toFixed(1)}" xChannelSelector="R" yChannelSelector="G"/></filter></defs>${terres}</svg>${noms}
    <div class="ptitre"><h1>Les trois provinces</h1><p>Plus de terres, plus de riz, plus d'hommes\u00a0: prends les trois provinces voisines.</p></div>
    <div class="pavoir"><span><b>${c.koku}</b> koku ${kokuIcon(18)}</span><span>Ta levée\u00a0: <b>${C.nextCap(c)}</b>${chevIcon(16)}</span></div>
    <div class="pmenu"><button class="cbtn" data-act="home" title="La conquête est sauvegardée">‹ Accueil</button><button class="cbtn" data-act="recommencer">Recommencer</button><button class="cbtn" data-act="hommes" title="Qui compose ton clan, homme par homme">Les hommes du clan</button></div></div>
    <div class="cband pband">${fiche}<span class="pvide"></span><button class="camp" data-act="camp">Camp</button>${sel ? `<button class="go" data-act="go">Attaquer ${sel.province}</button>` : ''}</div>`;
}

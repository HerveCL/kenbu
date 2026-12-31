/* Usages du temps des samouraïs (Hervé, 26/12/2026) : de courtes notes vérifiées sur la vie, l'équipement et les coutumes, pour qui veut en savoir plus.
 * Chacune se présente quand la chose arrive dans la campagne : une par étape au plus, jamais deux fois dans la même partie. Aucun effet sur les règles, aucun affichage ici.
 * Les textes sont acceptés par Hervé, un par un : ne jamais les réécrire sans lui ; 330 signes au plus. Sources : « Kenbu – Usages du temps des samouraïs ». */
import type { UnitType } from './board';
import type { Campaign } from './campaign';

export type UsageKey = 'coupes' | 'lame' | 'corde' | 'dents' | 'sandales' | 'porte' | 'nom' | 'lettre';
export interface Usage { cle: UsageKey; titre: string; /** grand signe de la page du menu */ kanji: string; texte: string }
export const USAGES: Usage[] = [
  { cle: 'coupes', titre: 'Trois coupes avant le départ', kanji: '盃', texte: 'Avant de partir au combat, le chef buvait du saké en trois fois, avec un morceau d\'ormeau séché, une châtaigne et une algue. Dits à la suite, leurs noms formaient un jeu de mots : frapper, vaincre, se réjouir.' },
  { cle: 'sandales', titre: 'Des sandales pour les chevaux', kanji: '馬', texte: 'Les chevaux ne portaient pas de fers mais des sandales, tressées en paille de riz. Elles s\'usaient vite et coûtaient très peu. Ces chevaux étaient petits, environ un mètre trente au garrot, et leurs cavaliers descendaient souvent de selle pour se battre.' },
  { cle: 'lame', titre: 'La lame raccourcie', kanji: '刀', texte: 'Les longs sabres des cavaliers d\'autrefois gênaient un homme à pied. On les raccourcissait donc par le bas, du côté de la poignée. C\'est là que le forgeron avait gravé son nom, et il partait souvent avec le morceau coupé. Beaucoup de grandes lames sont restées anonymes.' },
  { cle: 'corde', titre: 'La corde qui se mange', kanji: '縄', texte: 'Le fantassin attachait ses vivres avec une corde en tiges de taro, bouillies dans une pâte de soja salée, puis séchées. Quand il ne restait plus rien à attacher, il jetait la corde dans l\'eau chaude et en faisait sa soupe.' },
  { cle: 'nom', titre: 'Changer de nom', kanji: '名', texte: 'Un garçon de famille guerrière devenait adulte vers quinze ans. Ce jour-là, il changeait de vêtements, de coiffure et de nom. Celui de son enfance ne servait plus. Dans certaines familles, on le gardait pour le prochain héritier.' },
  { cle: 'porte', titre: 'La petite porte', kanji: '茶', texte: 'La porte d\'une maison de thé mesurait environ soixante-cinq centimètres de haut. On y entrait à genoux, la tête la première, quel que soit son rang. Avant cela, le guerrier laissait son sabre dehors, sur un râtelier placé près de l\'entrée.' },
  { cle: 'dents', titre: 'Les dents noires', kanji: '歯', texte: 'Après la bataille, on rassemblait au château les têtes des ennemis tués. Les femmes y attachaient une étiquette avec le nom, puis noircissaient les dents de celles qui les avaient blanches. Les nobles se teignaient les dents en noir : une telle tête faisait un plus beau trophée.' },
  { cle: 'lettre', titre: 'Une lettre du camp', kanji: '文', texte: 'En 1575, un guerrier écrit à sa femme depuis le camp. Sa lettre tient en une ligne : « Prends garde au feu, ne fais pas pleurer Osen, nourris bien le cheval. » Osen était leur fils. De la bataille, il ne dit rien.' },
];
export const usage = (cle: UsageKey) => USAGES.find(u => u.cle === cle)!;

/** Écrans de papier où une note peut se présenter. */
export type LieuUsage = 'arrivee' | 'bilan' | 'camp' | 'carnet';
/** Ce qui vient de se passer sur cet écran et que la campagne ne garde pas. */
export interface Faits { /** le chef ennemi est tombé */ chef?: boolean; /** une arme vient d'être changée pour un sabre */ sabre?: boolean; /** un jeune homme vient d'être recruté */ jeune?: boolean }
/** Fantassins au visage jeune (numéros de personnages.ts) : la note sur l'âge adulte n'accompagne pas un vétéran. */
const JEUNES = [0, 1, 2, 4, 5, 7, 12, 14];
export const estJeune = (m: { type: UnitType; portrait?: number }) => (m.type === 'soldat' || m.type === 'monomi') && JEUNES.includes(m.portrait!);
/** Trésor « presque vide » : plus de quoi recruter personne. */
export const TRESOR_BAS = 5;
/** Notes dont c'est le moment, la plus juste d'abord. */
export function moments(c: Campaign, ou: LieuUsage, f: Faits = {}): UsageKey[] {
  const n = c.nodes.find(x => x.id === c.path[c.path.length - 1]), halte = n?.kind === 'village' || n?.kind === 'sanctuaire' || n?.kind === 'rencontre', oui = (k: UsageKey, si?: boolean) => (si ? [k] : []);
  if (ou === 'carnet') return ['lettre'];
  if (ou === 'bilan') return oui('dents', f.chef);
  if (ou === 'arrivee') return [...oui('coupes', c.path.length === 1 && (c.annee || 1) === 1), ...oui('porte', halte && n!.kind !== 'rencontre'), ...oui('sandales', c.path.length > 1 && c.clan.some(m => m.type === 'cavalier'))];
  return [...oui('lame', f.sabre), ...oui('nom', f.jeune), ...oui('corde', !!n && !halte && (c.results[n.id] === 'defaite' || c.koku < TRESOR_BAS))];
}
/** Une étape : une province de la marche, ou l'hiver. */
const etape = (c: Campaign) => `${c.annee || 1}.${c.hiver ? 'hiver' : c.path.length}`;
/** La note à montrer sur cet écran, s'il y en a une : la même tant qu'on reste à cette étape ; rien si l'étape en a déjà montré une ailleurs. */
export function rencontrer(c: Campaign, ou: LieuUsage, f: Faits = {}): Usage | null {
  const vues = (c.usages ||= []), ici = vues.find(v => v.etape === etape(c));
  if (ici) return ici.ou === ou ? usage(ici.cle) : null;
  const cle = moments(c, ou, f).find(k => !vues.some(v => v.cle === k)); if (!cle) return null;
  vues.push({ cle, etape: etape(c), ou }); return usage(cle);
}

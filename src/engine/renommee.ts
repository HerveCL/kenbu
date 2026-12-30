/* Kenbu – la renommée du clan (règles acceptées par Hervé, 29 et 30/12/2026), sans affichage.
 * Une jauge de 0 à 10, qui part de 5 ; elle monte quand Kamon aide ou tient parole, elle baisse quand il refuse, recule ou perd. Elle ne change jamais la force au combat :
 * seulement le prix des soins, des recrues et du riz d'un héritier, et l'hiver un prétendant déjà aguerri. Au printemps, elle revient de deux points vers 5.
 * Une aide coûte toujours quelque chose de vrai (des koku, un homme, une lame) : aucune des deux réponses n'est meilleure sur tout.
 * Grande campagne seulement ; une campagne commencée avant part de 5, elle aussi. Les textes des pages sont dans src/ui/affaires.ts. */
import type { Campaign } from './campaign';
import { ALLIE, moinsDeLevee, type Scene } from './recit';

export const DEPART = 5, MAX_RENOMMEE = 10, RETOUR = 2;
export type Niveau = 'mauvaise' | 'moyenne' | 'bonne';
export const niveauDe = (r: number): Niveau => (r <= 3 ? 'mauvaise' : r <= 6 ? 'moyenne' : 'bonne');
export const renommee = (c: Campaign) => c.renommee ?? DEPART;
export const niveau = (c: Campaign): Niveau => (c.genre ? 'moyenne' : niveauDe(renommee(c)));
/** La renommée monte ou baisse, entre 0 et 10. */
export function bouger(c: Campaign, d: number) { if (!c.genre && d) c.renommee = Math.max(0, Math.min(MAX_RENOMMEE, renommee(c) + d)); }
/** Le printemps : deux points vers 5. */
export const oublier = (c: Campaign) => { const r = renommee(c); bouger(c, Math.sign(DEPART - r) * Math.min(RETOUR, Math.abs(DEPART - r))); };

/** Ce qu'elle change : soin au camp, riz demandé par un héritier, koku de plus par recrue. */
export const SOIN: Record<Niveau, number> = { mauvaise: 10, moyenne: 8, bonne: 7 };
export const RIZ_HERITIER: Record<Niveau, number> = { mauvaise: 8, moyenne: 6, bonne: 4 };
export const RECRUE: Record<Niveau, number> = { mauvaise: 2, moyenne: 0, bonne: 0 };
/** Expérience du prétendant aguerri : une étoile. */
export const XP_PRETENDANT = 4;

/** Une bataille, un homme qui se replie, celui qui couvre la retraite, l'adieu d'un vétéran, le riz laissé aux moines. */
export const VICTOIRE = 1, DEFAITE = -1, REPLI = -1, COUVERTE = 1, ADIEU = { oui: 1, non: -1 }, OFFRANDE = 1;
/** Ce que chaque réponse d'une page change. */
export const EFFETS: Partial<Record<Scene, Record<string, number>>> = {
  comptes: { deux: 1, nous: -1 }, pont: { oui: 1, non: -1 }, recolte: { oui: 2, non: -2 }, moisson: { oui: 1, non: -1 },
  lame: { oui: -1, non: 2 }, refugies: { oui: 1, non: -1 }, corps: { oui: 1, non: -1 }, appel: { oui: 2, non: -2 },
};
export const effet = (s: Scene, reponse?: string) => (reponse && EFFETS[s]?.[reponse]) || 0;

// ---------- les pages ----------
/** `lame` : garder la lame de renom (oui) ou la rendre (non) ; les trois autres : envoyer des hommes, levée −1 à la prochaine bataille. */
export type Affaire = 'lame' | 'corps' | 'appel' | 'refugies';
export interface Affaires { /** déjà venues : une seule fois dans toute la partie, sauf les lames de renom */ vues: Affaire[]; /** clan du seigneur mort au combat, qui attend chez nous */ corps?: string; /** lame de renom qu'on vient de trouver (numéro) */ lame?: number; reponse?: 'oui' | 'non' }
export const estAffaire = (s: string): s is Affaire => s === 'lame' || s === 'corps' || s === 'appel' || s === 'refugies';
const vue = (c: Campaign, s: Affaire) => !!c.affaires?.vues.includes(s);
/** Le corps du seigneur vaincu : une seule fois dans toute la partie (Hervé, 29/12/2026 : au-delà, trop difficile). */
export const corpsAttendu = (c: Campaign) => !c.genre && !vue(c, 'corps') && !c.affaires?.corps;
export const laisserCorps = (c: Campaign, clan: string) => { (c.affaires ||= { vues: [] }).corps = clan; };
export const trouverLame = (c: Campaign, arme: number) => { (c.affaires ||= { vues: [] }).lame = arme; };
/** Le clan qui appelle à l'aide : le premier qui a retiré sa signature, jamais le vieil allié. */
export const appelant = (c: Campaign) => c.recit?.retirees.find(k => k !== ALLIE);
/** L'appel vient la première année, à la cinquième étape ; les réfugiés, à partir de la deuxième année, dès la deuxième étape. Jamais deux levées de moins pour une même bataille :
 *  rien n'est demandé tant que la levée est déjà baissée. */
export function affaireDue(c: Campaign): Affaire | null {
  if (c.genre || moinsDeLevee(c)) return null;
  if (c.affaires?.corps && !vue(c, 'corps')) return 'corps';
  if (!vue(c, 'appel') && c.step >= 5 && appelant(c)) return 'appel';
  return !vue(c, 'refugies') && (c.annee || 1) >= 2 && c.step >= 2 ? 'refugies' : null;
}
/** La lame de renom trouvée dans le château pris, avant la chronique : la garder, ou la rendre à la famille vaincue. */
export const lameDue = (c: Campaign): Affaire | null => (c.hiver && c.ratelier?.some(a => a.id === c.affaires?.lame) ? 'lame' : null);
export const lameTrouvee = (c: Campaign) => c.ratelier?.find(a => a.id === c.affaires?.lame);
export function repondreAffaire(c: Campaign, reponse: 'oui' | 'non') { if (!affaireDue(c) && !lameDue(c)) throw new Error('Personne n\'attend de réponse'); (c.affaires ||= { vues: [] }).reponse = reponse; }
export function tournerAffaire(c: Campaign, s: Affaire) {
  const a = c.affaires!, oui = a.reponse === 'oui'; delete a.reponse;
  if (!a.vues.includes(s)) a.vues.push(s);
  if (s === 'lame') { // rendue, elle est perdue pour toute la partie : elle compte toujours parmi les deux lames de renom
    const x = lameTrouvee(c); delete a.lame;
    if (!oui && x) { c.ratelier = c.ratelier!.filter(y => y !== x); c.log.push(`${x.surnom || 'La lame'} est rendue à la famille.`); const k = c.chroniques?.at(-1); if (k) k.armes = k.armes.filter(y => y.id !== x.id); }
    return;
  }
  if (s === 'corps') delete a.corps;
  if (oui) { (c.demandes ||= { vues: [] }).moins = true; c.log.push('Des hommes sont partis : levée −1 à la prochaine bataille.'); }
}

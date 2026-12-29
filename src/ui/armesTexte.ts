/* Kenbu – mots des armes du clan (planches montrées à Hervé le 26/12/2026) : ce qu'est chaque arme, à quoi on la reconnaît, et qui l'a portée. */
import { type Arme, type Facture, type Forge, type Porteur, batailles, estLame, prisA, repriseA, sensDe } from '../engine/armesClan';
import { WEAPONS } from '../engine/board';
import type { Campaign } from '../engine/campaign';
import { saisonEtape } from '../engine/campaign';

const FORGE: Record<Forge, { lieu: string; province: string; trempe: string }> = {
  shimada: { lieu: 'de Shimada', province: 'Suruga', trempe: 'Trempe notare : de lentes vagues mêlées de demi-cercles.' },
  muramasa: { lieu: 'de Muramasa', province: 'Ise', trempe: 'Le même dessin sur les deux faces, comme dans un miroir.' },
  odawara: { lieu: 'd\'Odawara', province: 'Sagami', trempe: 'Trempe hitatsura : des taches claires sur toute la lame.' },
  seki: { lieu: 'de Seki', province: 'Mino', trempe: 'Trempe sanbonsugi, « les trois cèdres » : des pointes groupées par trois.' },
  osafune: { lieu: 'd\'Osafune', province: 'Bizen', trempe: 'Trempe en pinces de crabe. Plus de quatre-vingts forgerons y signaient du même nom.' },
  dotanuki: { lieu: 'de Dōtanuki', province: 'Higo', trempe: 'Lame large et épaisse, sans ornement.' },
  norishige: { lieu: 'de Norishige', province: 'Etchū', trempe: 'Acier veiné comme une écorce de pin.' },
};
/** Yumi et kanabō : aucun atelier n'est connu comme le sont les forges ; `court` pour la liste, `titre` et `quoi` pour la fiche, `signe` sous la loupe. */
const AUTRE: Partial<Record<Facture, { court: string; titre: string; quoi: string; signe: string }>> = {
  nu: { court: 'Bambou nu', titre: 'Bambou nu, sans laque', quoi: 'Arc de bambou et de bois, sans laque.', signe: 'Le rotin tient ensemble le bambou et le bois.' },
  noire: { court: 'Laque noire', titre: 'Laque noire, rotin espacé', quoi: 'Arc de bambou et de bois, laqué de noir (nuri-yumi).', signe: 'Le rotin tient ensemble le bambou et le bois. La laque les garde de la pluie.' },
  shigeto: { court: 'Laque noire et rotin serré', titre: 'Rotin serré (shigetō)', quoi: 'Arc laqué de noir et cerclé de rotin : l\'arc du commandant.', signe: 'Trente-six tours de rotin au-dessus de la poignée, vingt-huit au-dessous.' },
  nurigome: { court: 'Tout laqué de noir', titre: 'Tout laqué de noir (nurigome-dō)', quoi: 'Arc de bambou et de bois, fait pour la pluie.', signe: 'Tout est laqué, même le rotin.' },
  rouge: { court: 'Laque rouge', titre: 'Laque rouge, liens noirs', quoi: 'Arc de bambou et de bois, laqué de rouge.', signe: 'Le rotin tient ensemble le bambou et le bois. La laque les garde de la pluie. En rouge, elle est rare.' },
  spirale: { court: 'Laque brune', titre: 'Laque brune, rotin en spirale', quoi: 'Arc de bambou et de bois, laqué de brun.', signe: 'Un seul lien de rotin s\'enroule d\'un bout à l\'autre.' },
  bandes: { court: 'Chêne et bandes de fer', titre: 'Bandes de fer (naga-fukurin)', quoi: 'Masse de chêne taillée à huit pans, garnie de fer.', signe: 'De longues bandes de fer sont clouées sur le bois.' },
  ruban: { court: 'Chêne et ruban de fer', titre: 'Ruban de fer (hirumaki)', quoi: 'Masse de chêne taillée à huit pans, garnie de fer.', signe: 'Un ruban de fer cloué s\'enroule autour du bois et l\'empêche de fendre.' },
  tete: { court: 'Chêne à tête de fer', titre: 'Tête de fer', quoi: 'Masse de chêne taillée à six pans.', signe: 'Le bout est gainé de fer et tenu par trois cercles.' },
  pointes: { court: 'Chêne et pointes', titre: 'Pointes de fer', quoi: 'Masse de chêne ronde.', signe: 'Des pointes carrées sont plantées en rangées.' },
  barre: { court: 'Barre de fer', titre: 'Barre de fer (kanemuchi)', quoi: 'Barre de fer à six pans.', signe: 'Ni bois, ni clous : son poids suffit.' },
  clous: { court: 'Tout en fer', titre: 'Tout en fer (tetsubō)', quoi: 'Masse de fer à huit pans.', signe: 'Ses clous arrondis s\'appellent des étoiles (hoshi).' },
};
const GARDE = ['Fer martelé, sans ornement.', 'Fer martelé, lune et oies percées.', 'Fer ajouré : un pin.', 'Fer percé de fleurs de cerisier.', 'Fer ajouré en roue.', 'Fer ajouré : deux grues.', 'Fer gravé d\'écailles de tortue.',
  'Fer semé de petits clous de laiton.', 'Fer martelé, taillé au carré.', 'Fer gravé de rinceaux.', 'Fer ajouré : des calebasses.', 'Fer gravé de vagues.'];
const POIGNEE = ['corde de chanvre', 'cuir laqué', 'soie brune', 'soie bleu nuit', 'soie rousse', 'soie brune'];

/** « de Genta », « d'Isuke ». */
export const deNom = (nom: string) => (/^[aeiouyâêîôûéèāēīōū]/i.test(nom) ? 'd\'' : 'de ') + nom;
export const mot = (a: Arme) => WEAPONS[a.type].name.toLowerCase();
/** Son nom : son surnom, sinon « Le katana de Genta », d'après celui qui la porte ou l'a portée en dernier. */
export const nomArme = (a: Arme) => { const p = a.porteurs.filter(x => x.fin?.quoi !== 'repris').at(-1); return a.surnom || (p ? `Le ${mot(a)} ${deNom(p.name)}` : WEAPONS[a.type].name); };
export const sens = (a: Arme) => (a.surnom ? `« ${sensDe(a.surnom)} »` : '');
const facture = (a: Arme) => (estLame(a.type) ? 'forge ' + FORGE[a.facture as Forge].lieu : AUTRE[a.facture]!.court);
/** Sous son nom, dans la liste. */
export const courte = (a: Arme) => { if (a.surnom) return courteAvecNom(a); const f = facture(a); return f.charAt(0).toUpperCase() + f.slice(1); };
/** Ce qu'elle est : sa qualité, sa poignée. */
export function quoi(a: Arme): string {
  if (!estLame(a.type)) return AUTRE[a.facture]!.quoi;
  const p = ` Poignée de ${POIGNEE[a.poignee!]}.`, nom = WEAPONS[a.type].name;
  return { serie: `Lame faite en série pour les armées (taba-gatana).${p}`, commande: `${nom} forgé sur commande (chūmon-uchi), signé.${p}`, raccourcie: `Ancienne lame raccourcie (suriage), sans signature. On devine sa forge, on n'en est jamais sûr.`, renom: `Lame de renom (meibutsu), prise ${a.site ? a.site + ', tenue par le' : 'au château du'} clan ${a.chateau}.` }[a.qualite];
}
/** Seules les lames de renom comptent au combat. */
export const effet = (a: Arme) => (a.qualite === 'renom' ? 'DÉG +1 au premier coup de chaque combat' : '');
export const titreFacture = (a: Arme) => (estLame(a.type) ? `Forge ${FORGE[a.facture as Forge].lieu}, province ${deNom(FORGE[a.facture as Forge].province)}` : AUTRE[a.facture]!.titre);
export const signe = (a: Arme) => (estLame(a.type) ? FORGE[a.facture as Forge].trempe : AUTRE[a.facture]!.signe);
export const garde = (a: Arme) => (a.garde === undefined ? '' : GARDE[a.garde]);

const NOMBRE = ['aucune', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'], RANG = ['premier', 'deuxième', 'troisième', 'quatrième'];
const SAISON = { printemps: 'printemps', ete: 'été', automne: 'automne', hiver: 'hiver' };
const rang = (an: number) => RANG[an - 1] || `${an}e`;
const maj = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** Pourquoi le clan la garde : à qui on l'a prise, combien d'hommes et de batailles ; vide pour une lame de renom que personne n'a encore portée. */
export function raison(a: Arme): string {
  const p = prisA(a), r = repriseA(a), n = batailles(a), h = a.porteurs.filter(x => !x.clan).length, nb = NOMBRE[n] || String(n), b = n ? `, ${nb} bataille${n > 1 ? 's' : ''}` : '';
  const pris = p ? `Pris à ${p.name}, chef du clan ${p.clan}.` : '', vie = h ? `${h > 1 ? `${maj(NOMBRE[h] || String(h))} hommes l'ont portée` : 'Un homme l\'a portée'}${b}.` : '';
  return [pris, vie, r ? `Perdue, puis reprise au clan ${r.clan} en ${r.fin!.province}.` : ''].filter(Boolean).join(' ');
}
/** Une ligne par porteur : ses batailles avec elle, et comment il l'a quittée. */
export function vieAvec(c: Campaign, p: Porteur): string {
  const n = p.batailles, b = n ? `${maj(NOMBRE[n] || String(n))} bataille${n > 1 ? 's' : ''}.` : '', f = p.fin;
  if (!f) return `Depuis le ${rang(p.annee)} printemps. ${b || 'Pas encore de bataille.'}`;
  if (f.quoi === 'pris') return `Chef du clan ${p.clan}, tué en ${f.province}.`;
  if (f.quoi === 'repris') return `Guerrier du clan ${p.clan}, tué en ${f.province}.`;
  const quand = f.step !== undefined ? SAISON[saisonEtape(c, f.step)] : '';
  const fin = f.quoi === 'mort' ? `Tombé en ${f.province}, le ${rang(f.annee)} ${quand}.` : f.quoi === 'adieu' ? `Il a quitté l'armée, le ${rang(f.annee)} hiver.` : 'Il a pris une autre arme.';
  return `${b} ${fin}`.trim();
}
/** « Katana, forge de Seki » : l'arme et ce qui la distingue, pour celle d'un homme. */
export const courteAvecNom = (a: Arme) => { const f = facture(a); return `${WEAPONS[a.type].name}, ${f.charAt(0).toLowerCase() + f.slice(1)}`; };
/** « Son katana », ou son surnom. */
export const leur = (a: Arme) => a.surnom || `Son ${mot(a)}`;

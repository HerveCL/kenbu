/* Personnages du jeu (Hervé, 23/12/2026) : chaque visage a un nom fixe, que le joueur peut changer, et une courte vie (métier, croyances, passé), sans effet sur les règles.
 * L'ordre est celui des portraits (tools/portraits/personnages.py) : le personnage n° 0 est dessiné dans <clan>-<rang>-1.webp. Aucun affichage ici. */
import type { Player, UnitType } from './board';

export interface Personnage { nom: string; histoire: string }
/** Fantassins et cavaliers : les mêmes hommes pour tous les clans, reteints à leurs couleurs ; jamais le même dans les deux camps. */
const SOLDATS: Personnage[] = [
  { nom: 'Taro', histoire: 'Son père tenait le bac de la Tenryū. Une nuit de crue, une armée l\'a réquisitionné, et le bac n\'est pas revenu. Depuis, il marche devant les colonnes et sonde les gués avec une perche. Il compte à voix haute les hommes qui passent.' },
  { nom: 'Goro', histoire: 'Il a perdu aux dés la rizière de sa mère, puis le bœuf. Il s\'est engagé pour rembourser et envoie sa solde au village chaque automne. On ne lui a jamais répondu. Il joue encore, mais le chapelet qu\'elle lui a donné n\'a jamais servi de mise.' },
  { nom: 'Kenta', histoire: 'Enfant, il veillait les rizières contre les sangliers, seul dans une hutte sur pilotis. Il garde maintenant les nuits du camp et reconnaît chaque homme à son pas. Un hiver, il a laissé entrer un pas qu\'il connaissait. Il y a eu quatre morts.' },
  { nom: 'Isao', histoire: 'Trente ans de service. Il a porté son capitaine blessé pendant deux jours de marche et reçu une lettre de félicitations, qu\'il garde dans un étui de bambou. Avec elle, la liste des voisins partis le même matin que lui. Il les raye lui-même.' },
  { nom: 'Genji', histoire: 'Deux villages se battaient pour l\'eau d\'une digue. Il a reçu en plein visage le coup de faucille destiné à son frère cadet, et tué l\'homme qui la tenait. Son frère cultive toujours la terre. Lui n\'avait plus le droit de rester.' },
  { nom: 'Shin', histoire: 'Il rentrait de la coupe du bois. Les soldats avaient pris la récolte, puis les femmes et les enfants, pour les vendre au port. Il parle peu. Quand un convoi de captifs croise l\'armée, il regarde chaque visage. Sa sœur aurait dix-neuf ans.' },
  { nom: 'Daigo', histoire: 'Il brassait le saké d\'un temple de Nara, qui en vivait mieux que des offrandes. Le temple a brûlé avec les cuves pleines. Au camp, il goûte l\'eau de chaque puits avant les autres, la fait tourner en bouche, et rend son avis comme pour un grand cru.' },
  { nom: 'Jin', histoire: 'Cadet d\'une famille de convoyeurs de Sakamoto, il menait des chevaux de bât vers Kyōto. Il part devant, revient, repart. Après son premier combat, il a demandé aux prisonniers le nom de l\'homme qu\'il avait tué. Il le dit chaque soir avec ceux de ses parents.' },
  { nom: 'Zenbei', histoire: 'Maçon d\'Anō, comme son père. Un éclat de pierre lui a pris un œil pendant qu\'il montait le rempart d\'un château. De l\'autre, il voit où un mur cédera. Il a aidé à prendre deux forteresses. L\'une d\'elles était de sa main.' },
  { nom: 'Yahei', histoire: 'Chasseur d\'ours dans les monts de Dewa. Avant d\'entrer en forêt, il se lave à l\'eau froide et ne parle plus. Il fait de même avant une bataille. Son fils chassait avec lui. L\'avalanche ne l\'a rendu qu\'au printemps.' },
  { nom: 'Juzo', histoire: 'Il rançonnait les voyageurs au col de Suzuka. Pris avec sept compagnons, il attendait son tour quand un officier a demandé qui connaissait les sentiers. Il a levé la main. L\'été, à la fête des morts, il allume sept feux.' },
  { nom: 'Kazuo', histoire: 'Pêcheur de bonites sur la côte de Kii. Trois barques sont sorties, la sienne est rentrée. Les veuves continuaient de lui apporter à manger. Il est parti s\'engager à l\'intérieur des terres. Il annonce la pluie une demi-journée d\'avance et dort mal loin des vagues.' },
  { nom: 'Ukyo', histoire: 'Il était page d\'un seigneur mort à vingt-six ans. Les autres pages l\'ont suivi dans la mort. Lui avait reçu l\'ordre de conduire les enfants chez leur grand-mère. Il l\'a fait, à pied, en dix-neuf jours. Il sert parmi les fantassins et tait son nom de famille.' },
  { nom: 'Tetsu', histoire: 'En Izumo, il nourrissait le four à sable de fer trois jours et trois nuits de suite. Il a forgé des socs, puis des pointes de lance, quand on ne lui a plus commandé que cela. Après les combats, il ramasse le fer. Certaines pointes portent sa marque.' },
  { nom: 'Senta', histoire: 'Troisième fils, sans terre à recevoir. L\'année où la récolte a pourri, il s\'est engagé pour le riz. Il en met chaque jour une poignée de côté, sans savoir pour qui. Ses mains tremblent jusqu\'au premier choc. Ensuite, on peut se placer à côté de lui.' },
  { nom: 'Sakon', histoire: 'Il tenait les livres d\'un prêteur. Quand les paysans ont forcé l\'entrepôt pour brûler leurs dettes, c\'est lui qui leur a ouvert, après avoir tout recopié. Au camp, il écrit les lettres de ceux qui ne savent pas. Il lit aussi les réponses, et parfois il les adoucit.' },
  { nom: 'Kanbei', histoire: 'Moine, il suivait les armées sans arme. Il disait dix fois le nom d\'Amida à l\'oreille des mourants, puis allait raconter leur fin aux familles. Un soir, des pillards achevaient les blessés. Il a ramassé une lame. Il récite toujours, pour les deux camps.' },
  { nom: 'Masao', histoire: 'Il montre aux recrues comment nouer le riz dans le dos et tromper la soif en regardant une prune salée. Ses deux fils l\'ont appris de lui. Ils sont enterrés dans deux provinces différentes. À chaque départ, il demande par où passe la route.' },
  { nom: 'Shiro', histoire: 'Né en Echigo, où l\'on sort l\'hiver par le toit. Il portait le sel aux villages de montagne. Quand la guerre a fermé la route, il est passé de nuit, dix-neuf fois. La vingtième, son frère est parti à sa place. Il n\'est pas revenu.' },
];
const CAVALIERS: Personnage[] = [
  { nom: 'Hideo', histoire: 'À sept ans, il a été remis en otage pour garantir une alliance. On l\'a bien traité : un maître de lettres, un cheval, une chambre près de la porte. Puis son père a rompu l\'alliance. On ne l\'a pas tué. Il cherche encore à qui il le doit.' },
  { nom: 'Raiden', histoire: 'Son grand-père a fait forger ce masque à soixante ans, avec une moustache blanche, pour rire de son âge. On l\'a rapporté deux fois d\'une bataille sans celui qui le portait. Lui en a vingt-quatre. À la revue, les anciens s\'inclinent devant le masque.' },
  { nom: 'Riku', histoire: 'Fils d\'un marchand de chevaux de Mutsu, il a appris à monter sans selle, sur des bêtes à demi dressées. Il rit quand l\'une d\'elles le jette à terre. Dans sa doublure est cousu un sutra copié par sa mère. Il s\'arrête au milieu d\'une ligne.' },
  { nom: 'Tokuma', histoire: 'Son domaine tenait dans une vallée : onze maisons et un sanctuaire. Il s\'est soumis à un voisin puissant pour la garder. Il l\'a servi vingt ans et a tenu un col avec neuf hommes. La vallée a été donnée à un autre. Son cheval y est né.' },
  { nom: 'Seiji', histoire: 'Formé au sabre à Kashima, il a traversé six provinces pour se mesurer à d\'autres écoles. Il note chaque duel dans un carnet : le lieu, la lumière, l\'erreur commise. La page de Harima ne porte qu\'un nom. Ils avaient eu le même maître.' },
  { nom: 'Torao', histoire: 'Ascète des montagnes, il guidait les pèlerins au son de la conque, et son casque en garde la forme. Il connaît les herbes, recoud les plaies, veille les fiévreux. Il ne met le masque que pour se battre. Des hommes qu\'il a guéris en ont peur.' },
  { nom: 'Ryo', histoire: 'Il portait les ordres d\'une aile à l\'autre, une grande cape de soie gonflée dans le dos. À dix-huit ans, il a épuisé deux chevaux pour transmettre un ordre de retraite. La charge était partie. Il selle depuis avant l\'aube, même les jours de repos.' },
  { nom: 'Rokuro', histoire: 'Il jouait les valets menteurs dans une troupe de farceurs, de sanctuaire en sanctuaire. Un seigneur lui a offert un cheval pour rire. Il a appris à le monter. Le soir, il imite les officiers, et les officiers viennent écouter. Il ne fait jamais les morts.' },
  { nom: 'Mamoru', histoire: 'Le château est tombé pendant qu\'il était en campagne. Sa femme avait barré la porte de l\'intérieur et mis le feu. On lui a remis un peigne. Il porte le blanc du deuil par-dessus l\'armure. Le délai prescrit est passé depuis longtemps.' },
];
/** Seigneurs du camp adverse : dix numéros par clan (Mitsuboshi dès 0, Kurogane dès 10, Yukishiro dès 20). */
export const SEIGNEURS_PAR = 10;
const CLANS_ADVERSES = ['Mitsuboshi', 'Kurogane', 'Yukishiro'];
/** Seigneurs : chacun appartient à un seul clan (Hishi, puis les clans adverses). */
const SEIGNEURS: Record<Player, Personnage[]> = {
  0: [
    { nom: 'Satoru', histoire: 'Adopté à douze ans par un seigneur sans fils, il a appris par cœur les ancêtres d\'une maison qui n\'était pas la sienne. À vingt ans, il en a défendu la porte contre ses propres cousins. Une fois l\'an, il rend visite à sa première mère. Il s\'annonce comme un invité.' },
    { nom: 'Kohei', histoire: 'Il a pris part à vingt sièges et en a conduit neuf. Il tient le registre des veuves et vérifie que le riz leur est livré. Levé avant ses hommes, il copie chaque matin une page de sutra. Après une bataille, il en copie davantage.' },
    { nom: 'Makoto', histoire: 'Cadet, il était promis au temple. Il y a passé neuf ans à balayer et à lire les classiques chinois. Ses deux aînés sont morts la même semaine, et on est venu le chercher. À sa première bataille, ses cheveux n\'avaient pas repoussé. Il a gardé le sourire des moines.' },
    { nom: 'Hisao', histoire: 'Le matin de son premier combat, un cerf a traversé les rangs sans fuir. Il y a vu un messager du sanctuaire de Kasuga et en porte les bois. Douze hommes l\'entouraient ce jour-là. Il est le dernier. Il n\'a plus jamais chassé.' },
  ],
  1: [
    { nom: 'Takeo', histoire: 'Avant une campagne, il parcourt le terrain habillé en marchand, et un commis compte les pas. En Kaga, un vieux passeur lui a montré un gué, puis offert le thé. L\'armée est passée par là. Il a fait rebâtir le village et n\'y est pas retourné.' },
    { nom: 'Osamu', histoire: 'Il s\'est rasé le crâne à cinquante ans, comme on entre en religion, et a gardé le commandement. Il rend la justice le matin, si bas que les plaideurs retiennent leur souffle. Un jour, il a condamné l\'un de ses fils. Le greffier a demandé le nom. Il l\'a répété.' },
    { nom: 'Tadao', histoire: 'À neuf ans, il a vu son père s\'ouvrir le ventre pour que la garnison ait la vie sauve. Le vainqueur a tenu parole. L\'éventail de son casque est celui de ce jour-là, refait en fer. Il respecte une trêve à l\'heure près.' },
    { nom: 'Naoto', histoire: 'Voué à Marishiten, la déesse qu\'on ne peut ni voir ni saisir, il fait marcher ses troupes de nuit, les mors enveloppés de linge. Une fois, deux de ses colonnes se sont battues entre elles jusqu\'au jour. Il a élevé un autel à cet endroit. Il y porte l\'encens lui-même.' },
  ],
};

/** Seigneurs de Kurogane et de Yukishiro (vies approuvées par Hervé le 24/12/2026), rencontrés en campagne seulement. */
const SEIGNEURS_FER_ET_NEIGE: Personnage[][] = [
  [
    { nom: 'Iwao', histoire: 'Son château a tenu onze mois de siège. Il pesait lui-même le riz de chaque foyer, le sien compris, et a fait exécuter un intendant pour deux mesures cachées. Il mange beaucoup depuis. Il ne laisse jamais un grain au fond du bol.' },
    { nom: 'Genba', histoire: 'Il a pris trois forteresses sans un assaut, en promettant la vie sauve à ceux qui ouvriraient. Il a tenu parole deux fois. Il reçoit les messagers avec le sourire, les fait bien nourrir et retient le nom de leurs enfants.' },
    { nom: 'Tsuneo', histoire: 'Il est entré dans une tour en feu pour sauver les registres du clan. Il en est ressorti sans voix, le bas du visage brûlé. Il commande au tambour, et ses hommes connaissent neuf batteries. Au printemps, il mène lui-même les bœufs du premier labour.' },
  ],
  [
    { nom: 'Yukio', histoire: 'Il a chassé le lièvre en raquettes avant de savoir lire. Un hiver, il a conduit par les crêtes quatre cents hommes que l\'ennemi croyait bloqués par la neige. Trente et un ont gelé. Chaque année, la première nuit de neige, il dort dehors.' },
    { nom: 'Fuyuki', histoire: 'Il a succédé à son père à seize ans. Le conseil attendait qu\'il se taise. Il a demandé les comptes des greniers : il en manquait un tiers. Deux conseillers sont partis dans la nuit. Il a gardé leurs fils auprès de lui et leur apprend à compter.' },
    { nom: 'Hajime', histoire: 'Il dresse ses faucons lui-même et les relâche au bout de trois hivers. Son frère servait un autre maître, sur l\'autre rive du fleuve. Ils se sont envoyé des oiseaux pendant dix ans. Le dernier est revenu seul, le lendemain de la bataille.' },
  ],
];
SEIGNEURS_FER_ET_NEIGE.forEach((clan, k) => clan.forEach((p, n) => { SEIGNEURS[1][SEIGNEURS_PAR * (k + 1) + n] = p; }));

/** Numéros des visages d'un rang (seigneurs : ceux du clan ; un clan sans seigneurs à lui a ceux de Mitsuboshi). */
export function reserve(owner: Player, type: UnitType, clan?: string): number[] {
  if (type !== 'roi') return (type === 'soldat' ? SOLDATS : CAVALIERS).map((_, n) => n);
  const k = owner ? Math.max(0, CLANS_ADVERSES.indexOf(clan || '')) : 0;
  return Object.keys(SEIGNEURS[owner]).map(Number).filter(n => Math.floor(n / SEIGNEURS_PAR) === k);
}
/** Taille de cette réserve. */
export const nbVisages = (owner: Player, type: UnitType, clan?: string): number => reserve(owner, type, clan).length;
/** Un kiba-musha promu daimyō garde son visage : son portrait est le numéro du cavalier, plus PROMU. */
export const PROMU = 100;
/** Rang et numéro du dessin d'un portrait. */
export const dessin = (type: UnitType, portrait: number): { type: UnitType; n: number } => (type === 'roi' && portrait >= PROMU ? { type: 'cavalier', n: portrait - PROMU } : { type, n: portrait });
export const portraitValide = (owner: Player, type: UnitType, portrait: number | undefined): portrait is number => {
  if (portrait === undefined || !Number.isInteger(portrait) || portrait < 0) return false;
  const d = dessin(type, portrait); return d.type === 'roi' ? !!SEIGNEURS[owner][d.n] : d.n < nbVisages(owner, d.type);
};
export function personnage(owner: Player, type: UnitType, portrait: number): Personnage {
  const d = dessin(type, portrait); return (d.type === 'soldat' ? SOLDATS : d.type === 'cavalier' ? CAVALIERS : SEIGNEURS[owner])[d.n];
}
/** Un même homme a la même clé, quel que soit son camp. */
export const cleVisage = (owner: Player, type: UnitType, portrait: number): string => { const d = dessin(type, portrait); return d.type + (d.type === 'roi' ? owner : '') + ':' + d.n; };

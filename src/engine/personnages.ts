/* Personnages du jeu (Hervé, 23/12/2026) : chaque visage a un nom fixe, que le joueur peut changer, et une courte vie (métier, croyances, passé), sans effet sur les règles.
 * L'ordre est celui des portraits (tools/portraits/personnages.py) : le personnage n° 0 est dessiné dans <clan>-<rang>-1.webp. Aucun affichage ici. */
import type { Player, UnitType } from './board';

export interface Personnage { nom: string; histoire: string }
/** Fantassins et cavaliers : les mêmes hommes pour tous les clans, reteints à leurs couleurs ; jamais le même dans les deux camps. */
const SOLDATS: Personnage[] = [
  { nom: 'Taro', histoire: 'Il a grandi au bord de la rivière Tenryū, où son père faisait traverser les voyageurs en bac. Il voit tout de suite si un cours d\'eau peut se passer à pied. L\'armée l\'envoie donc devant, avec une longue perche. Il compte les hommes à voix haute pendant la traversée, et il n\'en a encore perdu aucun.' },
  { nom: 'Goro', histoire: 'Il a perdu aux dés la rizière de sa mère, puis son bœuf. Il s\'est engagé pour la rembourser et lui envoie sa solde chaque automne. Il joue encore, mais seulement des haricots. À ce jour, il en doit plus de deux mille à ses camarades.' },
  { nom: 'Genta', histoire: 'Enfant, il passait ses nuits dans une cabane sur pilotis pour éloigner les sangliers des rizières. Il en a gardé une oreille excellente et reconnaît chaque homme du camp à son pas. Une nuit, un espion a réussi à imiter l\'un d\'eux. Depuis, il demande aussi le mot de passe, même à son capitaine.' },
  { nom: 'Isuke', histoire: 'Il sert depuis trente ans, plus longtemps que la plupart de ses officiers. Il a un jour porté son capitaine blessé pendant deux jours de marche. Il en a reçu une lettre de félicitations, qu\'il garde dans un étui de bambou. Comme il ne sait pas lire, il la fait lire à voix haute par chaque nouvelle recrue.' },
  { nom: 'Genji', histoire: 'Son village et celui d\'en face se disputaient l\'eau des rizières, et la querelle a tourné à la bagarre. En protégeant son frère cadet, il a reçu un coup de faucille au visage et tué un homme. Il a dû partir pour que la paix revienne. Son frère lui garde chaque année une part de la récolte.' },
  { nom: 'Shinza', histoire: 'Des soldats ont pillé son village pendant qu\'il coupait du bois en forêt. Sa jeune sœur a été emmenée et vendue dans un port, comme beaucoup de captifs à l\'époque. Il s\'est engagé pour pouvoir voyager et la chercher. Dans chaque ville, il interroge les marchands. Il a déjà retrouvé deux voisins.' },
  { nom: 'Kisuke', histoire: 'Il fabriquait du saké dans un temple de Nara, dont c\'était le meilleur revenu. Quand le temple a brûlé, il a perdu son travail et s\'est engagé. Au camp, il goûte l\'eau de chaque puits avant les autres et la commente comme un grand cru. On se moque de lui, mais personne ne boit avant son avis.' },
  { nom: 'Jinbei', histoire: 'Sa famille transportait des marchandises à cheval entre Sakamoto et Kyōto. Il connaît les raccourcis, les bonnes auberges et le prix de tout. Pendant les marches, il part devant, revient donner des nouvelles, puis repart. Il parle sans arrêt, sauf après un combat.' },
  { nom: 'Zenbei', histoire: 'Il vient d\'Anō, un village célèbre pour ses bâtisseurs de remparts. Un éclat de pierre lui a fait perdre un œil, mais il voit encore très bien où un mur est fragile. L\'armée l\'emploie donc pour prendre des châteaux. Il a fait tomber un rempart qu\'il avait construit lui-même. Il en reste un peu vexé.' },
  { nom: 'Yahei', histoire: 'Il chassait l\'ours dans les montagnes de Dewa, au nord du pays. Avant chaque chasse, la coutume voulait qu\'on se lave à l\'eau froide et qu\'on garde le silence. Il fait la même chose avant une bataille. Ses camarades en ont ri au début. Plusieurs font maintenant comme lui.' },
  { nom: 'Juzo', histoire: 'Il a longtemps volé les voyageurs au col de Suzuka. Le jour de son arrestation, un officier cherchait un guide qui connaisse les sentiers de montagne. Il s\'est proposé, et cela lui a sauvé la vie. Il se dit honnête depuis. Ses camarades surveillent quand même leur sac.' },
  { nom: 'Kasuke', histoire: 'Pêcheur sur la côte de Kii, il a été le seul à rentrer d\'une tempête. Il n\'a plus voulu reprendre la mer et s\'est engagé loin des côtes. Il sait annoncer la pluie une demi-journée à l\'avance. Les officiers lui demandent son avis avant chaque départ, et le bruit des vagues lui manque pour dormir.' },
  { nom: 'Ukyo', histoire: 'De famille noble, il servait un jeune seigneur. À la mort de celui-ci, il a conduit ses enfants en lieu sûr, à pied, pendant dix-neuf jours. Il s\'est ensuite engagé comme simple fantassin, sans dire d\'où il vient. Ses bonnes manières l\'ont vite trahi, mais ses camarades font semblant de ne rien voir.' },
  { nom: 'Tobei', histoire: 'Il était forgeron en Izumo, une région connue pour son fer. Il fabriquait des charrues, mais avec la guerre on ne lui commandait plus que des pointes de lance. Il a fini par suivre l\'armée. Il répare le matériel de toute la troupe et garde un morceau de fer pour sa prochaine charrue.' },
  { nom: 'Senta', histoire: 'Troisième fils d\'une famille de paysans, il n\'avait aucune terre à espérer. Après une mauvaise récolte, il s\'est engagé pour manger à sa faim. Ses mains tremblent avant chaque combat, et il ne s\'en cache pas. Dès que la bataille commence, il ne recule plus.' },
  { nom: 'Sakon', histoire: 'Comptable chez un prêteur d\'argent, il a ouvert la porte aux paysans venus brûler leurs dettes. Il a perdu sa place le soir même. Au camp, il écrit les lettres de ceux qui ne savent pas et leur lit les réponses. Quand une nouvelle est mauvaise, il l\'adoucit.' },
  { nom: 'Kanbei', histoire: 'Moine bouddhiste, il suivait les armées pour prier auprès des mourants et raconter leur fin aux familles. Un soir, il a dû prendre une arme pour protéger des blessés contre des pillards. Il est resté soldat. Il récite toujours, pour les morts des deux camps.' },
  { nom: 'Mataza', histoire: 'Vieux soldat, il forme les nouvelles recrues. Il leur apprend à porter leur riz, à soigner leurs pieds et à tromper la soif en regardant une prune salée. Il a perdu ses deux fils à la guerre. Il est dur avec les jeunes, parce qu\'il veut les voir rentrer chez eux.' },
  { nom: 'Shiro', histoire: 'Il vient d\'Echigo, où la neige est si haute l\'hiver qu\'on sort parfois par le toit. Il portait du sel aux villages de montagne. Quand la guerre a coupé la route, il a continué de nuit, par des sentiers que peu de gens connaissaient. Il a fait dix-neuf voyages. Au vingtième, son frère est parti à sa place. Il n\'est pas revenu.' },
];
const CAVALIERS: Personnage[] = [
  { nom: 'Hyogo', histoire: 'À sept ans, il a été envoyé comme otage chez un clan voisin, pour garantir une alliance. C\'était l\'usage, et on l\'a bien traité : il y a appris à lire et à monter à cheval. Quand son père a rompu l\'accord, ses hôtes avaient le droit de le tuer. Ils l\'ont laissé partir, et il ne l\'a jamais oublié.' },
  { nom: 'Geki', histoire: 'Son masque de fer appartenait à son grand-père, qui l\'avait commandé avec une moustache blanche pour rire de ses soixante ans. Lui n\'en a que vingt-quatre. De loin, l\'ennemi croit affronter un vieillard et se méfie moins. Il trouve la plaisanterie toujours aussi bonne.' },
  { nom: 'Rihei', histoire: 'Fils d\'un marchand de chevaux de Mutsu, il a appris à monter sans selle, sur des bêtes à peine dressées. Il choisit toujours l\'animal le plus difficile et rit quand il se fait jeter à terre. Sa mère a cousu une prière dans la doublure de son vêtement.' },
  { nom: 'Tanomo', histoire: 'Il possédait un petit domaine : une vallée, onze maisons et un sanctuaire. Pour le protéger, il a servi pendant vingt ans un seigneur plus puissant, qui l\'a finalement donné à un autre. Il est parti avec son cheval, né dans cette vallée. Il cherche un chef qui tienne parole.' },
  { nom: 'Seibei', histoire: 'Formé au sabre dans la célèbre école de Kashima, il a traversé six provinces pour défier d\'autres combattants. Il note chaque duel dans un carnet : le lieu, la lumière, l\'erreur commise. Il a arrêté le jour où il a gravement blessé un ancien camarade. Il se sert maintenant du carnet pour former les plus jeunes.' },
  { nom: 'Kaisen', histoire: 'Religieux des montagnes, il guidait les pèlerins au son de la conque, dont son casque a la forme. Il connaît les herbes, recoud les plaies, veille les fiévreux. Au combat, il porte un masque. Des hommes qu\'il a guéris en ont peur.' },
  { nom: 'Yoichi', histoire: 'Messager à cheval, il portait les ordres d\'un bout à l\'autre du champ de bataille. Une grande cape de soie le rendait visible de loin. À dix-huit ans, malgré deux chevaux épuisés, il est arrivé trop tard avec un ordre de retraite. Depuis, il est toujours prêt avant tout le monde.' },
  { nom: 'Rokuro', histoire: 'Il jouait les valets menteurs dans une troupe de farceurs, de sanctuaire en sanctuaire. Un seigneur lui a offert un cheval pour plaisanter, et il a appris à le monter. Le soir, il imite les officiers, et les officiers viennent écouter. Il ne fait jamais les morts.' },
  { nom: 'Shuri', histoire: 'Sa femme est morte dans la prise d\'un château, pendant qu\'il combattait ailleurs. Il porte depuis le blanc du deuil par-dessus l\'armure. Le délai prescrit est passé depuis longtemps.' },
];
/** Éclaireurs et gardes du corps (visages, noms et vies acceptés par Hervé, 26/12/2026) : à eux seuls, communs à tous les clans. */
const ECLAIREURS: Personnage[] = [
  { nom: 'Mohei', histoire: 'Il faisait du charbon de bois dans les montagnes d\'Ise. Pour réussir la cuisson, il fallait surveiller la fumée jour et nuit. Il en a gardé une patience rare et peut rester deux jours caché dans un fourré. Il revient avec le nombre de feux, de chevaux et de sentinelles. Ensuite, il dort.' },
  { nom: 'Gohei', histoire: 'Il vendait des aiguilles et des remèdes de village en village. Les gardes le laissaient passer, et il retenait tout : la hauteur des murs, le prix du riz, le nom des chiens. Un officier l\'a interrogé pendant une heure, puis l\'a engagé. Il vend toujours ses remèdes en chemin. Certains sont efficaces.' },
  { nom: 'Heita', histoire: 'Pendu au bout d\'une corde, il cueillait un champignon noir qui ne pousse que sur les falaises. Son père tenait la corde. Une nuit, avec cette même corde, il a escaladé un rempart pour entrer dans un château et en ouvrir la porte. Il avait parié avec un camarade qu\'il y arriverait. Il attend encore d\'être payé.' },
  { nom: 'Kihei', histoire: 'Depuis quarante ans, il guide des armées dans les montagnes de Shinano. À une trace dans la boue, il sait combien d\'hommes sont passés et depuis quand. Sa vue baisse, et seul son petit-fils le sait. Le garçon marche à côté de lui et lui décrit à voix basse ce qu\'il voit.' },
  { nom: 'Tosuke', histoire: 'Il gardait la nuit les entrepôts de Sakai, le grand port marchand. Un soir, il s\'est endormi, et le feu a détruit trois rues. Personne ne l\'a accusé, mais il a quitté la ville. Il dort mal depuis et se propose pour tous les tours de garde. Ses camarades ne lui ont jamais demandé pourquoi.' },
  { nom: 'Saburo', histoire: 'Fils d\'un aubergiste installé sur la route de Kyōto, il a grandi avec les accents de toutes les provinces. Il les imite si bien qu\'on le croit partout du pays. Il a passé un mois dans un camp ennemi et s\'y est fait deux amis. Il demande de leurs nouvelles aux prisonniers.' },
];
const GARDES: Personnage[] = [
  { nom: 'Gonza', histoire: 'Son père gardait déjà la maison où il est né. Lors d\'une attaque, il s\'est placé dans l\'entrée et l\'a tenue seul, le temps de faire sortir tout le monde. Son maître lui a proposé une terre en récompense. Il a demandé qu\'on élargisse plutôt la porte, parce qu\'il s\'y cognait depuis des années.' },
  { nom: 'Mondo', histoire: 'Avant celui-ci, il a gardé trois chefs. Les deux premiers sont morts de vieillesse, et il en est fier. Le troisième a été tué au combat pendant que lui était malade, à deux jours de marche. Il n\'a plus manqué un seul jour de service, même avec de la fièvre.' },
  { nom: 'Kyuzo', histoire: 'Il luttait au sumo pendant les fêtes de sanctuaire. Un seigneur qui aimait ces tournois l\'a engagé le soir d\'une victoire. Il mange comme trois et s\'en excuse à chaque repas. Au combat, il a un jour renversé un cheval et son cavalier. Il est ensuite retourné voir si le cheval allait bien.' },
  { nom: 'Sakyo', histoire: 'Page dès l\'âge de dix ans, il servait le thé, portait les messages et goûtait les plats de son seigneur. L\'un d\'eux était empoisonné, et il est resté couché un mois. À son retour, on l\'a nommé garde du corps. Il a des manières parfaites et ne mange que ce qu\'il a vu préparer.' },
  { nom: 'Heizo', histoire: 'Il gardait la porte d\'un château en Kai. Un soir de pluie, il a refusé d\'ouvrir à un cavalier qui ne connaissait pas le mot de passe. C\'était le seigneur, qui rentrait de la chasse et a dû dormir dans une grange. Le lendemain, le seigneur en a fait son garde du corps. Il a aussi appris le mot de passe.' },
  { nom: 'Shozo', histoire: 'Il rit fort, connaît le nom de tout le monde et passe pour un distrait. Pendant un banquet, il a remarqué qu\'un serviteur avait les mains d\'un homme d\'épée. Il l\'a arrêté avant qu\'il n\'approche de son chef, puis il a fini son bol. Quand il salue quelqu\'un, il regarde toujours ses mains.' },
];
/** Seigneurs du camp adverse : dix numéros par clan (Mitsuboshi dès 0, Kurogane dès 10, Yukishiro dès 20, Shiranami dès 30, Akagiri dès 40, Homura dès 50). */
export const SEIGNEURS_PAR = 10;
export const CLANS_ADVERSES = ['Mitsuboshi', 'Kurogane', 'Yukishiro', 'Shiranami', 'Akagiri', 'Homura'];
/** Seigneurs : chacun appartient à un seul clan (Hishi, puis les clans adverses). */
const SEIGNEURS: Record<Player, Personnage[]> = {
  0: [
    { nom: 'Ujinao', histoire: 'Adopté à douze ans par un seigneur sans fils, il a dû apprendre par cœur les ancêtres de sa nouvelle famille. À vingt ans, il a défendu leur château contre ses propres cousins. Une fois l\'an, il rend visite à sa première mère. Il se fait annoncer comme un invité.' },
    { nom: 'Kamon', histoire: 'Il a participé à vingt sièges et en a dirigé neuf. Il tient lui-même la liste des veuves du clan et vérifie qu\'elles reçoivent leur riz. Chaque matin, avant le réveil du camp, il recopie une page de prières. Après une bataille, il en recopie davantage.' },
    { nom: 'Makoto', histoire: 'Fils cadet, il devait devenir moine et a passé neuf ans dans un temple. Ses deux aînés sont morts la même semaine, et on est venu le chercher. À sa première bataille, ses cheveux n\'avaient pas encore repoussé. Il a gardé du temple son calme et son sourire.' },
    { nom: 'Danjo', histoire: 'Le matin de son premier combat, un cerf a traversé les rangs sans avoir peur. Il y a vu un bon présage, car c\'est l\'animal sacré du sanctuaire de Kasuga. Il en porte les bois et n\'a plus jamais chassé. Des douze hommes qui l\'entouraient ce jour-là, il est le dernier.' },
  ],
  1: [
    { nom: 'Takeo', histoire: 'Avant une campagne, il va voir le terrain lui-même, déguisé en marchand. En Kaga, un vieux passeur lui a montré un gué et offert le thé. L\'armée est passée par là, et le village a été détruit. Il l\'a fait rebâtir. Il n\'y est pas retourné.' },
    { nom: 'Doan', histoire: 'À cinquante ans, il s\'est rasé le crâne comme un moine, mais il a gardé le commandement. Il rend la justice le matin, d\'une voix si basse que tout le monde se tait pour l\'entendre. Un jour, il a condamné l\'un de ses fils. Le greffier a cru mal entendre. Il a répété le nom.' },
    { nom: 'Gyobu', histoire: 'Il avait neuf ans quand son père a donné sa vie pour que la garnison de son château soit épargnée. Le vainqueur a tenu parole, et il ne l\'a pas oublié. L\'éventail de son casque rappelle celui de son père. Il respecte une trêve à l\'heure près.' },
    { nom: 'Naoie', histoire: 'Il prie Marishiten, une déesse qu\'on ne peut ni voir ni saisir, et fait marcher ses troupes de nuit, les mors enveloppés de linge. Une fois, dans le noir, deux de ses colonnes se sont battues entre elles jusqu\'au matin. Il a élevé un autel à cet endroit. Il y porte l\'encens lui-même.' },
  ],
};

/** Seigneurs des autres clans adverses, dans l'ordre de CLANS_ADVERSES (vies approuvées par Hervé : Kurogane et Yukishiro le 24/12/2026, un seul homme pour Shiranami, Akagiri et Homura le 26/12/2026). */
const SEIGNEURS_RIVAUX: Personnage[][] = [
  [
    { nom: 'Ienaga', histoire: 'Son château a tenu onze mois de siège. Il pesait lui-même la ration de riz de chaque famille, y compris la sienne, et a fait exécuter un intendant qui en avait caché. Depuis, il mange beaucoup et ne laisse jamais un grain au fond du bol.' },
    { nom: 'Genba', histoire: 'Il a pris trois forteresses sans combattre, en promettant la vie sauve à ceux qui ouvriraient les portes. Il a tenu parole deux fois. Il reçoit les messagers avec le sourire, les nourrit bien et retient le nom de leurs enfants.' },
    { nom: 'Oribe', histoire: 'Il est entré dans une tour en feu pour sauver les registres du clan. Il en est ressorti brûlé au visage et sans voix. Il donne maintenant ses ordres au tambour, et ses hommes connaissent ses neuf signaux. Au printemps, il mène lui-même les bœufs du premier labour.' },
  ],
  [
    { nom: 'Yukio', histoire: 'Il chassait le lièvre en raquettes avant de savoir lire. Un hiver, il a fait passer quatre cents hommes par les crêtes, alors que l\'ennemi les croyait bloqués par la neige. Trente et un sont morts gelés. Chaque année, à la première neige, il dort dehors.' },
    { nom: 'Jibu', histoire: 'Il a succédé à son père à seize ans, et ses conseillers pensaient diriger à sa place. Il a demandé les comptes des greniers : il manquait un tiers du riz. Deux conseillers se sont enfuis dans la nuit. Il a gardé leurs fils auprès de lui et leur apprend à compter.' },
    { nom: 'Shuzen', histoire: 'Il dresse lui-même ses faucons et les relâche au bout de trois hivers. Son frère servait le clan d\'en face, de l\'autre côté du fleuve. Pendant dix ans, ils se sont envoyé des oiseaux. Le dernier est revenu seul, le lendemain de la bataille.' },
  ],
  [{ nom: 'Tatewaki', histoire: 'Son clan vit du péage des bateaux. Un navire qui a payé hisse un pavillon, et plus personne n\'y touche. Un jour, ses deux neveux en ont pillé un quand même. Il a remboursé la cargaison, puis confié les neveux au marchand, qui les a fait ramer jusqu\'à l\'automne. À terre, il dort mal.' }],
  [{ nom: 'Kageyu', histoire: 'À quinze ans, il a vu deux armées se battre un jour entier pour une colline. Son père y est mort, et la colline n\'a servi à personne. Depuis, il ne cherche que le chef d\'en face. Il envoie d\'abord un peintre vendre des éventails dans son camp, et l\'homme revient avec son portrait. Il a gardé tous les portraits.' }],
  [{ nom: 'Daizen', histoire: 'Il a pris un fort en y mettant le feu. Le vent a tourné, et il a perdu quarante des siens. Il a écrit lui-même aux quarante familles. Depuis, il interdit les torches pendant un assaut et fait enfoncer les portes à coups d\'épaule. Il passe toujours le premier. On ne compte plus ses côtes cassées.' }],
];
SEIGNEURS_RIVAUX.forEach((clan, k) => clan.forEach((p, n) => { SEIGNEURS[1][SEIGNEURS_PAR * (k + 1) + n] = p; }));

/** Kamon, seigneur du clan Hishi : il commande et raconte la campagne, ce n'est pas une figurine du joueur (Hervé, 26 et 27/12/2026). Son visage ne se choisit plus ; une partie commencée avec lui le garde. */
export const KAMON = 1;
const HOMMES: Record<Exclude<UnitType, 'roi'>, Personnage[]> = { soldat: SOLDATS, cavalier: CAVALIERS, monomi: ECLAIREURS, hatamoto: GARDES };
/** Monomi et hatamoto : un visage à eux est numéroté à partir de PROPRE. En dessous, un visage emprunté aux fantassins ou aux cavaliers :
 * celui des parties commencées avant le 26/12/2026, et le secours quand les six hommes de la troupe sont tous pris ou morts. */
export const PROPRE = 50;
export const secours = (type: UnitType): number[] => (type === 'monomi' ? SOLDATS : type === 'hatamoto' ? CAVALIERS : []).map((_, n) => n);
/** Numéros des visages d'un rang (seigneurs : ceux du clan ; un clan sans seigneurs à lui a ceux de Mitsuboshi). */
export function reserve(owner: Player, type: UnitType, clan?: string): number[] {
  if (type === 'monomi' || type === 'hatamoto') return HOMMES[type].map((_, n) => PROPRE + n);
  if (type !== 'roi') return HOMMES[type].map((_, n) => n);
  const k = owner ? Math.max(0, CLANS_ADVERSES.indexOf(clan || '')) : 0;
  return Object.keys(SEIGNEURS[owner]).map(Number).filter(n => Math.floor(n / SEIGNEURS_PAR) === k && (owner || n !== KAMON));
}
/** Taille de cette réserve. */
export const nbVisages = (owner: Player, type: UnitType, clan?: string): number => reserve(owner, type, clan).length;
/** Un homme devenu taishō garde son visage : son portrait est son numéro dans la réserve de sa troupe d'origine, plus le nombre de cette troupe. */
export const PROMU = 100, PROMU_SOLDAT = 200, PROMU_MONOMI = 300, PROMU_HATAMOTO = 400;
/** Un fantassin qui monte à cheval (rencontres.ts) garde son visage lui aussi : son numéro de fantassin plus ce nombre. */
export const MONTE = 500;
export const portraitMonte = (portrait: number): number => portrait + MONTE;
const PROMUS = { cavalier: PROMU, soldat: PROMU_SOLDAT, monomi: PROMU_MONOMI, hatamoto: PROMU_HATAMOTO };
export const portraitPromu = (type: UnitType, portrait: number): number => { const d = dessin(type, portrait); return d.type === 'roi' ? portrait : d.n + PROMUS[d.type]; };
/** Rang et numéro du dessin d'un portrait : la réserve d'où vient cet homme. */
export const dessin = (type: UnitType, portrait: number): { type: UnitType; n: number } => {
  if (type === 'roi') return portrait < PROMU ? { type, n: portrait } : { type: (['cavalier', 'soldat', 'monomi', 'hatamoto'] as const)[Math.min(3, Math.floor(portrait / 100) - 1)], n: portrait >= PROMU_HATAMOTO ? portrait - PROMU_HATAMOTO : portrait % 100 };
  if (type === 'monomi' || type === 'hatamoto') return portrait >= PROPRE ? { type, n: portrait - PROPRE } : { type: type === 'monomi' ? 'soldat' : 'cavalier', n: portrait };
  if (type === 'cavalier' && portrait >= MONTE) return { type: 'soldat', n: portrait - MONTE };
  return { type, n: portrait };
};
const homme = (owner: Player, d: { type: UnitType; n: number }): Personnage | undefined => (d.type === 'roi' ? SEIGNEURS[owner] : HOMMES[d.type])[d.n];
export const portraitValide = (owner: Player, type: UnitType, portrait: number | undefined): portrait is number =>
  portrait !== undefined && Number.isInteger(portrait) && portrait >= 0 && !!homme(owner, dessin(type, portrait));
export const personnage = (owner: Player, type: UnitType, portrait: number): Personnage => homme(owner, dessin(type, portrait))!;
/** Un même homme a la même clé, quel que soit son camp. */
export const cleVisage = (owner: Player, type: UnitType, portrait: number): string => { const d = dessin(type, portrait); return d.type + (d.type === 'roi' ? owner : '') + ':' + d.n; };

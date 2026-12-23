/* Personnages du jeu (Hervé, 23/12/2026) : chaque visage a un nom fixe, que le joueur peut changer, et une ligne d'histoire, sans effet sur les règles.
 * L'ordre est celui des portraits (tools/portraits/personnages.py) : le personnage n° 0 est dessiné dans <clan>-<rang>-1.webp. Aucun affichage ici. */
import type { Player, UnitType } from './board';

export interface Personnage { nom: string; histoire: string }
/** Fantassins et cavaliers : les mêmes hommes pour tous les clans, reteints à leurs couleurs ; jamais le même dans les deux camps. */
const SOLDATS: Personnage[] = [
  { nom: 'Taro', histoire: 'Fils de passeur. Il n\'avait jamais quitté sa rivière.' },
  { nom: 'Goro', histoire: 'Joueur de dés. Il triche partout, sauf au combat.' },
  { nom: 'Kenta', histoire: 'Garde de nuit. Il ne dort que d\'un œil.' },
  { nom: 'Isao', histoire: 'Trente ans de service, et pas une promesse rompue.' },
  { nom: 'Genji', histoire: 'Il a gagné sa cicatrice en sauvant son frère.' },
  { nom: 'Shin', histoire: 'Il n\'a plus parlé depuis la chute de son village.' },
  { nom: 'Daigo', histoire: 'Brasseur de saké. On l\'entend rire avant la charge.' },
  { nom: 'Jin', histoire: 'Il frappe d\'abord et réfléchit ensuite.' },
  { nom: 'Zenbei', histoire: 'Il a perdu un œil. L\'autre voit tout.' },
  { nom: 'Yahei', histoire: 'Chasseur d\'ours. Patient, et sans pitié.' },
  { nom: 'Juzo', histoire: 'Ancien bandit. Le clan lui a laissé une seconde chance.' },
  { nom: 'Kazuo', histoire: 'Pêcheur. Aucune tempête ne l\'a fait rentrer au port.' },
  { nom: 'Ukyo', histoire: 'Samouraï déchu. Il cherche une mort digne de son nom.' },
  { nom: 'Tetsu', histoire: 'Forgeron. Il croit au fer plus qu\'aux hommes.' },
  { nom: 'Senta', histoire: 'Fils de paysans. Il a peur, et il avance quand même.' },
  { nom: 'Sakon', histoire: 'Il connaît les secrets de tous, et les fait payer.' },
  { nom: 'Kanbei', histoire: 'Ancien moine. Il prie pour ceux qu\'il va tuer.' },
  { nom: 'Masao', histoire: 'Il a formé la moitié du clan, et enterré l\'autre.' },
  { nom: 'Shiro', histoire: 'Venu des neiges. Le froid ne l\'a jamais arrêté.' },
];
const CAVALIERS: Personnage[] = [
  { nom: 'Hideo', histoire: 'Héritier d\'une grande maison. Il déteste perdre.' },
  { nom: 'Raiden', histoire: 'Personne n\'a jamais vu son masque reculer.' },
  { nom: 'Riku', histoire: 'Il parie sa vie chaque matin, et gagne chaque soir.' },
  { nom: 'Tokuma', histoire: 'Vieux loup des montagnes. Son cheval est son seul ami.' },
  { nom: 'Seiji', histoire: 'Duelliste. Il compte ses victoires, jamais ses torts.' },
  { nom: 'Torao', histoire: 'Le plus doux des hommes, une fois le masque ôté.' },
  { nom: 'Ryo', histoire: 'Premier en selle, dernier à mettre pied à terre.' },
  { nom: 'Rokuro', histoire: 'Il plaisante même en pleine charge.' },
  { nom: 'Mamoru', histoire: 'Il porte un masque depuis qu\'il a perdu les siens.' },
];
/** Seigneurs : chacun appartient à un seul clan (Hishi, puis Mitsuboshi). Kurogane et Yukishiro ont déjà les leurs, dessinés mais pas encore dans le jeu. */
const SEIGNEURS: Record<Player, Personnage[]> = {
  0: [
    { nom: 'Satoru', histoire: 'Il veut tout le Japon, et il le veut vite.' },
    { nom: 'Kohei', histoire: 'Vingt sièges derrière lui. Il n\'a plus rien à prouver.' },
    { nom: 'Makoto', histoire: 'Il sourit toujours avant de donner l\'ordre.' },
    { nom: 'Hisao', histoire: 'Vieux cerf du clan. Il a survécu à tous ses rivaux.' },
  ],
  1: [
    { nom: 'Takeo', histoire: 'Stratège. Il gagne ses batailles la veille.' },
    { nom: 'Osamu', histoire: 'Il ne hausse jamais la voix. Personne ne la hausse devant lui.' },
    { nom: 'Tadao', histoire: 'Il n\'a jamais pardonné, ni oublié.' },
    { nom: 'Naoto', histoire: 'Il marche la nuit et frappe avant l\'aube.' },
  ],
};

/** Taille de la réserve de visages d'un rang (seigneurs : ceux de son clan). */
export const nbVisages = (owner: Player, type: UnitType): number => (type === 'soldat' ? SOLDATS : type === 'cavalier' ? CAVALIERS : SEIGNEURS[owner]).length;
/** Un kiba-musha promu daimyō garde son visage : son portrait est le numéro du cavalier, plus PROMU. */
export const PROMU = 100;
/** Rang et numéro du dessin d'un portrait. */
export const dessin = (type: UnitType, portrait: number): { type: UnitType; n: number } => (type === 'roi' && portrait >= PROMU ? { type: 'cavalier', n: portrait - PROMU } : { type, n: portrait });
export const portraitValide = (owner: Player, type: UnitType, portrait: number | undefined): portrait is number => {
  if (portrait === undefined || !Number.isInteger(portrait) || portrait < 0) return false;
  const d = dessin(type, portrait); return d.n < nbVisages(owner, d.type);
};
export function personnage(owner: Player, type: UnitType, portrait: number): Personnage {
  const d = dessin(type, portrait); return (d.type === 'soldat' ? SOLDATS : d.type === 'cavalier' ? CAVALIERS : SEIGNEURS[owner])[d.n];
}
/** Un même homme a la même clé, quel que soit son camp. */
export const cleVisage = (owner: Player, type: UnitType, portrait: number): string => { const d = dessin(type, portrait); return d.type + (d.type === 'roi' ? owner : '') + ':' + d.n; };

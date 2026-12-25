/* Les quatre clans du jeu : terre, emblème et histoire (textes validés par Hervé, 26/12/2026). Aucun effet sur les règles.
 * Ne rien ajouter ni modifier dans ces textes sans son accord. */
export interface HistoireClan { nom: string; embleme: string; province: string; kanji: string; histoire: [string, string] }

export const CLANS_DU_JEU: HistoireClan[] = [
  { nom: 'Hishi', embleme: 'le losange', province: 'Mikawa', kanji: '三河', histoire: [
    'Une année sans récolte, les paysans de Mikawa ont survécu grâce à la châtaigne d\'eau, un fruit noir à pointes qu\'ils pêchaient dans les étangs et qu\'ils appelaient hishi. Quelques familles ont partagé leur réserve avec les villages voisins. Ce sont elles qu\'on a choisies pour commander. Le clan a gardé le nom du fruit, et sa forme, un losange, sur ses étendards.',
    'Le clan tient sa terre du shogun et lui envoie chaque automne une part de son riz. Une année de pluies, la récolte a été mauvaise, mais la part est partie entière, au jour dit. Pour tenir parole, le clan a laissé deux villages sans réserve pour l\'hiver. Leurs noms sont écrits au dos du reçu.'] },
  { nom: 'Mitsuboshi', embleme: 'les trois étoiles', province: 'Suruga', kanji: '駿河', histoire: [
    'Trois frères ont conquis Suruga ensemble. Plutôt que de découper la province, ils l\'ont gouvernée à trois et ont mis leurs règles par écrit, pour l\'eau, les dettes et les querelles. Cette loi vaut pour tout le monde, du seigneur au simple valet, et on la lit une fois par an dans chaque village. Les trois étoiles de leur étendard sont les trois frères.',
    'Le plus jeune a été le premier à enfreindre la loi. Ses frères l\'ont jugé comme n\'importe quel homme et lui ont retiré ses terres. Un conseiller a proposé de retirer aussi son étoile de l\'étendard. La loi ne le prévoyait pas. L\'étoile est restée.'] },
  { nom: 'Kurogane', embleme: 'le carré de fer', province: 'Ise', kanji: '伊勢', histoire: [
    'Ils étaient forgerons à Kuwana, en Ise. Un seigneur qui ne pouvait pas payer ses lances leur a cédé un péage, puis un autre. À sa mort, ils contrôlaient toute la route du grand sanctuaire. Une plaque de fer carrée, clouée à chaque barrière, montre aux pèlerins où l\'on paie. Elle est devenue l\'emblème du clan.',
    'Leurs rizières sont plus basses que le fleuve, et seules des digues les protègent. Une nuit de crue, la première a cédé. Pour sauver la plaine, le clan a fermé les portes de la seconde, alors qu\'un village se trouvait entre les deux. Onze habitants ont survécu. Ceux-ci ne payent plus le péage.'] },
  { nom: 'Yukishiro', embleme: 'la neige', province: 'Shinano', kanji: '信濃', histoire: [
    'En Shinano, la neige ferme les cols une partie de l\'année. Le clan élève des chevaux, mais il n\'a pas accès à la mer, et tout son sel vient de la côte. Un hiver, le clan Mitsuboshi a interdit qu\'on lui en vende. Le clan Hishi en a envoyé deux fois plus que d\'habitude, sans demander de prix.',
    'Trois ans plus tard, les Hishi manquaient de chevaux pour une guerre. Yukishiro leur a donné tous les siens, même ceux des labours. Aucun n\'est revenu, et au printemps les hommes ont tiré eux-mêmes les charrues. Le clan ne l\'a jamais dit aux Hishi.'] },
];

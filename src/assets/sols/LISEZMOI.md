# Sols de l'arène (PC)

Textures photographiées de Poly Haven (https://polyhaven.com), licence CC0 (libres, sans attribution obligatoire), choisies par Hervé
le 20/12/2026 (sols plus réalistes : terre, cailloux, végétation). Couleur en 1024 px (webp), relief (normales OpenGL) en 512 px (`-relief`).
Préparation : couleurs un peu retouchées (pierres rouges de la colline ramenées au gris, feuilles mortes moins orangées, herbe rase éclaircie).

| fichier | texture Poly Haven | retouche |
|---|---|---|
| roc-mousse | rocky_terrain | tons orangés désaturés à 80 % (pierre grise) |
| cailloux | rocks_ground_02 | tons orangés −45 %, saturation −10 % |
| roc-gris | rocks_ground_04 | un peu assombri |
| herbe-rase | rocky_terrain_02 | saturation −22 %, éclairci de 22 % |
| boue-feuilles | brown_mud_leaves_01 | saturation −5 % |
| feuilles | forest_leaves_02 | saturation −25 %, un peu assombri |
| vase | brown_mud_02 | un peu éclairci |
| prairie | forrest_ground_01 | aucune |
| ecorce | bark_brown_02 | saturation −10 % (troncs du marais) |

rocky_terrain_03 n'a pas été gardé : sa couleur est la même image que rocky_terrain.
Chaque arène mêle 3 de ces sols en zones (`SOL_VERSIONS` dans `src/ui/nature3d.ts`, 3 versions par terrain, tirée selon la disposition du combat ;
`?solv=0|1|2` impose une version pour comparer).

## Sols peints (par défaut depuis le 20/12/2026)

Images Gemini d'Hervé (dossier du projet `kenbu/decors-2012/sols-mixes/sol-*.png`), au style des objets : `peint-roche`, `peint-vase`,
`peint-feuilles` (feuilles de bambou), `peint-prairie`. Couleur 1024 px telle quelle ; relief calculé à partir de la clarté de l'image (512 px).
`?sols=photo` remet les sols photographiés ci-dessus.

`peint-feuilles` remplacé le 20/12/2026 au soir par `sol-bambou-v3.jpg` d'Hervé (dossier du projet `kenbu/decors-2012/sols-mixes/`) : terre sombre, petites feuilles ; répété 15 fois (`SOL_REPEAT`).

## Vagues de l'eau du marais (essai du 21/12/2026)

`vagues` : carte de relief d'eau de three.js (`examples/textures/waternormals.jpg`, licence MIT), réduite à 512 px. Elle glisse
lentement en deux couches croisées sous l'eau vivante du marais (`src/ui/eau3d.ts`, `?eau=A|B`).

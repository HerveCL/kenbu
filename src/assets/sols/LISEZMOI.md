# Sols de l'arène (PC)

## Sols peints

Images Gemini d'Hervé (dossier du projet `kenbu/sources/sols-arene/sols-mixes/sol-*.png`), au style des objets : `peint-roche`, `peint-vase`,
`peint-prairie`. Couleur 1024 px telle quelle ; relief calculé à partir de la clarté de l'image (512 px).
Les sols photographiés Poly Haven d'avant ont été retirés le 22/12/2026.

`peint-mousse` (forêt, 23/12/2026, remplace les feuilles de bambou) : images faites avec Gemini par Claude à la demande d'Hervé, ramenées à un vert de mousse sourd ; été, automne et hiver (images et recette : dossier du projet `kenbu/sources/sols-foret/`, prompt `kenbu/prompts/sol-foret-gemini.md`).

## Saisons (22/12/2026)

`<sol>-printemps|-automne|-hiver` : mêmes sols, images Gemini demandées avec l'accord d'Hervé ; le relief d'été sert à toutes. Un sol sans image de saison garde celle d'été (`SOLS` dans `src/ui/saisons.ts`).

## Vagues de l'eau du marais (essai du 21/12/2026)

`vagues` : carte de relief d'eau de three.js (`examples/textures/waternormals.jpg`, licence MIT), réduite à 512 px. Elle glisse
lentement en deux couches croisées sous l'eau vivante du marais (`src/ui/eau3d.ts`, `?eau=A|B`).

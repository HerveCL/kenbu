# Films du menu « Règles du jeu »

Les petites scènes de `src/ui/regles.ts` sont filmées dans le vrai jeu, sans carte graphique, puis montées en vidéos légères (WebM, muettes).
À refaire par lots, pas à chaque changement (Hervé, 24/12/2026) : la liste de ce qui attend est dans `kenbu/travail/2026-12-24-regles-du-jeu/registre.md`, dossier du projet.

1. `npm run build`
2. `node tools/regles/film.mjs but` (puis `placement`, `deplacement`, `combat`, `terrains`) : 1 à 8 minutes par scène, images dans `shots/regles/`. `--leger` pour vérifier un scénario en une minute.
3. `python3 tools/regles/monter.py shots/regles` : curseur, films, images fixes et repères des phrases (`films.json`) dans `src/assets/regles/`. `ffmpeg` et Pillow nécessaires.

`carte.webp` (chapitre « La campagne ») : `npm run capture -- campagne-carte4 --taille=2560x1440`, recadrée en 3:2 autour des provinces.
Le début de chaque phrase est donné par `phrase()` dans le scénario de la scène.

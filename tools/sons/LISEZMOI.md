# Bruitages

Sons choisis par Hervé sur la page « Écoute des bruitages Kenbu » (https://claude.ai/artifact/NUrDMGDkynm7TvmhvUBNbR), tous de Freesound,
licence CC0 vérifiée sur la page de chaque son (`licences.csv` : titre, auteur, adresse). Règle d'Hervé (21/12/2026) : gratuits et libres de droit seulement.

- `recette.txt` : pour chaque bruitage, le son et l'extrait gardé (Hervé : les sons d'origine étaient trop longs).
  Plusieurs lignes pour un même bruitage = variantes tirées au hasard (impacts et morts, choisies par Hervé le 24/12/2026).
- `couper.py <dossier des originaux>` : coupe, met tout au même niveau et écrit la bande `src/assets/sons/bruitages.mp3` avec `src/ui/sons.json`.
  Originaux : `kenbu/sources/sons/originaux-freesound/` dans le dossier du projet. Il faut `ffmpeg` et `numpy`.
- Force de chaque son dans le jeu : `FORCE` dans `src/ui/son.ts`.
- `guerre.py <originaux> <sortie>` : compose les trois roulements de tambours de guerre de l'arrivée d'une bataille (C6) à partir de quatre vrais coups CC0 ;
  le résultat se dépose avec les originaux, puis `couper.py` le met dans la bande. Dans le jeu : `guerre-1-emballement`.

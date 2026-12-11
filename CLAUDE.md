# Kenbu 剣舞 (La Guerre des clans) – consignes du dépôt

Jeu tactique au tour par tour (1 contre 1, Japon Sengoku) pour navigateur, PC et téléphone.
Hervé, le porteur du projet, n'est pas développeur : Claude code, teste et livre. Réponses en français, simples, sans jargon.

## Structure
- `src/engine/board.ts` : règles du plateau hexagonal + IA du plateau (aucun affichage).
- `src/engine/arena.ts` : arène tactique 7×7 + IA de l'arène (aucun affichage).
- `src/ui/` et `src/main.ts` : interface (SVG, sans framework).
- `tests/` : tests Vitest des règles. `e2e/play.mjs` : parties complètes jouées dans Chrome (Playwright).
- Les règles et l'affichage restent séparés : les versions suivantes (plateau 3D, figurines) ne changent que l'affichage.

## Boucle obligatoire pour chaque modification
1. Coder.
2. `npm run typecheck` puis `npm test` : corriger jusqu'au vert.
3. `npm run build` puis `npm run e2e` : parties jouées dans un vrai navigateur, captures dans `shots/`. Regarder les captures (mise en page, textes coupés, débordements), pas seulement le résultat.
4. Chaque bug trouvé : corriger et ajouter un test qui l'aurait détecté.
5. Ne jamais affaiblir ni supprimer un test pour le faire passer.
6. Livrer avec : ce qui a été testé, bugs corrigés, ce qu'un humain doit juger (ressenti, difficulté, ambiance).

Commandes : `npm run check` enchaîne tout. `npm run dev` lance le jeu en local.

## Décisions de jeu (ne pas changer sans l'accord d'Hervé)
- Clan de 6 points : roi 3, cavalier 2, soldat 1. 3 points de mouvement obligatoires par tour.
- Plateau 5 cases de côté (réglage 4 pour comparer). Zones de départ = 2 rangées, bonus de défense perdu définitivement en sortant.
- Ordre de frappe : Initiative (type + arme), défenseur d'abord à égalité.
- Armes cachées tant qu'on n'a pas combattu le pion ; l'IA ne triche pas.
- Kanabō : réglage A (recul 2, sans choc) ou B (recul 1, 1 PV si bloqué).

## Direction artistique
Fond sombre (laque, bois brûlé), palette minérale, accents vifs réservés à l'information. Titre « Kenbu 剣舞 » avec le kanji en rouge #c3362b ; sous-titre « La Guerre des clans » (onglet, application installée, stores).
Bengara #8F4536 pour le joueur, aigo #3E4D62 pour l'adversaire. Barres et sceaux droits (pas d'inclinaison).

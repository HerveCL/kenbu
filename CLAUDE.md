# Kenbu 剣舞 (La Guerre des clans) – consignes du dépôt

Jeu tactique au tour par tour (1 contre 1, Japon Sengoku) pour navigateur, PC et téléphone.
Hervé, le porteur du projet, n'est pas développeur : Claude code, teste et livre. Réponses en français, simples, sans jargon.

## Structure
- `src/engine/board.ts` : règles du plateau hexagonal + IA du plateau (aucun affichage).
- `src/engine/arena.ts` : arène tactique 6×8 + IA de l'arène (aucun affichage).
- `src/ui/` et `src/main.ts` : interface sans framework. `src/ui/board3d.ts` : plateau en relief (Three.js, chargé à part, rendu seulement quand quelque chose change) ; `src/ui/arena3d.ts` : arène en relief (vue haute, mêmes pions que le plateau, chargée avec le plateau 3D). `hexmath.ts` et `pick.ts` : géométrie et toucher, testés sans navigateur. Plan 2D et arène 2D de secours en SVG.
- `src/ui/nature3d.ts` (paysage PC) et `decor3d.ts` (outils PC : `isBig`, `safeNdc`) : affichage PC seulement, actif quand le dessin est large (`isBig`).
- `tests/` : tests Vitest des règles et du toucher. `e2e/play.mjs` : parties complètes jouées dans Chrome (Playwright), en relief 3D (clics à l'écran, WebGL logiciel) et en plan 2D.
- Les règles et l'affichage restent séparés : les versions suivantes (plateau 3D, figurines) ne changent que l'affichage.

## Boucle obligatoire pour chaque modification
1. Coder.
2. `npm run typecheck` puis `npm test` : corriger jusqu'au vert.
3. `npm run build` puis `npm run e2e` : parties jouées dans un vrai navigateur, captures dans `shots/`. Regarder les captures (mise en page, textes coupés, débordements), pas seulement le résultat.
4. Chaque bug trouvé : corriger et ajouter un test qui l'aurait détecté.
5. Ne jamais affaiblir ni supprimer un test pour le faire passer.
6. Livrer avec : ce qui a été testé, bugs corrigés, ce qu'un humain doit juger (ressenti, difficulté, ambiance).
7. Garder tout à jour dans le même tour, à chaque décision d'Hervé :
   - la section « Décisions de jeu » ou « Direction artistique » ci-dessous ;
   - le document « Kenbu – Règles du jeu » (https://claude.ai/artifact/CxtvdFYCv8ZdvnJBtxyskk) si une règle ou un chiffre change ;
   - la mémoire du projet ;
   - le jeu publié : toujours tout le dossier `dist`, en remplaçant l'ancien (une mise en ligne partielle a déjà cassé la 3D).

Commandes : `npm run check` enchaîne tout. `npm run dev` lance le jeu en local.

## Décisions de jeu (ne pas changer sans l'accord d'Hervé)
- Chaque pion est une troupe menée par un chef (choix d'Hervé le 13/12/2026) : nom court en partie « Daimyō / Kiba-musha / Ashigaru », nom long dans l'aide et la fiche « Seigneur daimyō / Cavalier kiba-musha / Fantassin ashigaru » (`TYPES` dans `board.ts` ; clés internes roi/cavalier/soldat inchangées). Prévoir des traductions plus tard : garder les textes rassemblés. Rang montré par des chevrons militaires (choix d'Hervé le 14/12/2026, `rankIcon` dans `pictos.ts`) : 3 daimyō, 2 kiba-musha, 1 ashigaru, à côté du type partout où il est écrit, pour les joueurs qui ne lisent pas le japonais.
- Clan de 6 points : daimyō 3, kiba-musha 2, ashigaru 1. 3 points de mouvement obligatoires par tour.
- Plateau allongé de 44 cases (rangées 5-6-7-8-7-6-5, 4 faces de 4 cases et 2 faces de 5), posé en longueur : zones de départ de 8 cases, rouge à gauche, bleue à droite (tranché par Hervé le 12/12/2026, remplace l'hexagone de 5 cases de côté). Bonus de défense perdu définitivement en sortant de sa zone. En 3D : sur écran large (PC), vue de côté, armées face à face à gauche et à droite (demande d'Hervé) ; sur téléphone en hauteur, caméra derrière la zone du joueur.
- Renforts (tranché par Hervé le 12/12/2026) : quand un combat éclate, les pions collés à la case, des deux camps, s'y joignent ; 3 par camp au plus, les plus forts d'abord ; un seul combat par tour ; gratuit ; le renfort reste sur sa case. Les anciennes sauvegardes (hexagone, sans renforts) se reprennent telles quelles.
- Marais : traversée 1 point, 2 pour le cavalier (tranché par Hervé le 13/12/2026). Textes des terrains : ligne « Plateau » + ligne « Combat » (`src/ui/terrainText.ts`).
- Expérience (confirmée par Hervé le 13/12/2026) : +1 XP par combat survécu, +1 par ennemi achevé ; niveaux à 2, 5 et 9 XP donnant +2 PV, puis +1 Attaque, puis +1 Défense.
- Ordre de frappe : Initiative (type + arme), défenseur d'abord à égalité.
- Armes cachées tant qu'on n'a pas combattu le pion ; l'IA ne triche pas.
- Kanabō : règle B (recul 1 case, 1 PV si bloqué), tranchée par Hervé ; plus de réglage dans le jeu.
- Arène de 6 cases de large et 8 de long (idée et choix d'Hervé le 14/12/2026, remplace le 7×7) : les clans partent des deux petits côtés et se font face sur la longueur (`W`, `H` dans `arena.ts`). À surveiller : une rangée d'approche de plus avantage un peu l'arc (simulation 1 contre 1 : arc 58 % → 64 % de victoires).

## Direction artistique
Ambiance « pierre » (choix d'Hervé le 13/12/2026, `src/ui/theme.ts`) : fond et cadres gris ardoise, le bois du plateau reste le seul brun ; palette minérale, accents vifs réservés à l'information. Titre « Kenbu 剣舞 » avec le kanji en rouge #c3362b ; sous-titre « La Guerre des clans » (onglet, application installée, stores).
Arène en relief, vue haute (maquette A choisie par Hervé le 14/12/2026) : caméra inclinée comme celle du plateau, 50° (`CAM_TILT` dans `board3d.ts`, demande d'Hervé le 14/12/2026 ; avant 68°) ; rochers ou touffes de bambous pour les obstacles ; plus aucun décor autour de l'arène (retiré par Hervé le 14/12/2026). Barre de PV posée à plat sur le bord bas de la case, devant le pion, pour ne pas cacher son picto (demande d'Hervé le 14/12/2026). Un pion posé juste devant une case dorée (déplacement) ou une cible rouge devient presque transparent, et un clic sur une case dorée passe avant le pion qui la masque ; ordre : cible touchée, case dorée sous le clic, cible sur la case, puis examen du pion (remarque d'Hervé le 15/12/2026, `arenaPick` dans `main.ts`).
Bengara #8F4536 pour le joueur, aigo #3E4D62 pour l'adversaire. Barres et sceaux droits (pas d'inclinaison).
PC (grand écran, choix d'Hervé le 14/12/2026, objectif Steam) : plateau et arène en plein écran sur un paysage naturel continu (`src/ui/nature3d.ts`), cases en filigrane (traits fins, contours rouge/bleu des zones), terrains en vrai relief (petites montagnes rocheuses, bosquets de bambous, marais avec roseaux), plus aucun décor autour du plateau (forêt et camps retirés par Hervé le 14/12/2026 : ils ne servaient à rien ; ni autour de l'arène). Cases étirées de 1,2× en largeur pour occuper l'écran (affichage seulement, les pions restent ronds ; demande d'Hervé le 14/12/2026). Panneaux posés sur le paysage : en haut, la dernière action du journal (sans le mot « Journal ») dans un bandeau à droite de l'écran, après le bouton « Vue d'ensemble » (au centre), un clic ouvre le journal complet (idée d'Hervé le 14/12/2026, `logTopHtml`), replié au départ, aligné en hauteur sur les boutons du haut ; un seul bandeau en bas : fiche complète du pion sélectionné (nom, type, arme, niveau, terrain, bonus, et PV / ATT / DÉF / DÉG / INI en toutes lettres à côté des pictos), boutons, bouton principal de taille modeste avec les sandales des points de déplacement en ligne au-dessus de son texte (maquette S1, 14/12/2026 ; sur téléphone elles restent à gauche des boutons), terrains. En haut à gauche, le kabuto rouge (symbole de l'application, sans « Kenbu » ni 剣舞) sert de bouton menu, et le bouton aide « ? » est juste à côté, même taille (48 px), avec un effet au survol (idée d'Hervé le 14/12/2026 ; le téléphone garde son bouton ⋯ à droite). Le journal ouvert peut passer sur le plateau : accepté par Hervé. Dans l'arène sur PC, bandeau compact et centré, bouton principal de 240 px (accord d'Hervé le 14/12/2026). Vue d'ensemble par défaut et à chaque tour (le placement en a besoin) ; zoom à la molette, glisser pour déplacer, bouton « Vue d'ensemble » ou Espace. Pion sur colline = sur le sommet, rochers derrière ; bambous et roseaux devant un pion deviennent transparents ; vaguelettes au marais. Le téléphone garde les terrains schématiques. `?pc=classique` = ancien affichage. Arène en longueur sur PC et aussi sur téléphone (essai demandé par Hervé le 14/12/2026 : debout, elle coupait les pions du haut) : ton clan à gauche, l'adversaire à droite ; `ARENA_LONG` dans `arena3d.ts`, `SqGrid.rot` dans `hexmath.ts`. Chips des terrains centrés en hauteur dans le bandeau PC (hauteur fixe 72 px). Points de déplacement = sandales (picto « Mvt »), pleines tant qu'il reste le point (choix d'Hervé le 14/12/2026). Bandeau PC (choix d'Hervé le 14/12/2026, maquette A) : chips des caractéristiques du pion sur fond washi clair #efe6d2 (information) ; chips des terrains sombres, car cliquables ; boutons Annuler/Début sombres, texte crème #e3d9c0 comme le prénom ; bouton principal rouge bengara tant qu'il reste des points (sandales crème), doré quand le tour peut finir.

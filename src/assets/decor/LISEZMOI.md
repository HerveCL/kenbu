# Décors détaillés (22/12/2026)

Modèles du catalogue public de Meshy, licence CC0 affichée sur chaque fiche (vérifiée le 22/12/2026), et originaux de nos propres rochers
(`dalle`, `dresse`, `falaise`, `rochers`, déposés par Hervé le 18/12/2026). `-petit` : version très légère pour les petites pierres.
`feuilles.webp`, `fleurs.webp` : bouquets peints découpés dans les planches Gemini d'Hervé. Préparation : `tools/objets/catalogue/`.

| Fichier | Quoi | Auteur | Lien |
|---|---|---|---|
| arbre | Arbre nu | xenon281 | https://www.meshy.ai/posts/leafless-tree-01a0e0ab-a0d0-74c3-a5d8-f7f5e7fcd00f |
| pin | Pin noueux étalé | Wispy | https://www.meshy.ai/posts/twisted-bonsai-juniper-tree-01a09a28-77a4-7025-883a-fe984add22d2 |
| pinhaut | Grand pin | rosss.swaney92 | https://www.meshy.ai/posts/019a6f13-cb69-7d4f-8ce5-bc1ce5f3f37d |
| matsu | Matsu (socle de terre retiré) | marrvel10 | https://www.meshy.ai/posts/019c0566-cfba-7f6e-a457-ee5e3649591f |
| pinroche | Pin sur rocher (Resilient Harmony) | Artisan | https://www.meshy.ai/posts/0199e9a3-38d8-71cb-bf8f-b8c4a7a7bf14 |
| cedre | Cèdre | alcon21801 | https://www.meshy.ai/posts/pacific-northwest-01a1716d-d284-7667-8f9f-4ecb06c5c7c3 |
| saule | Saule nu | vospn24 | https://www.meshy.ai/posts/01a1cc7b-f5a1-73f9-b82d-bfca0a453c70 |
| herbes | Herbes hautes | aaron.cordova | https://www.meshy.ai/posts/01a234bb-0d41-7774-8182-8b8873cda317 |
| roseaux | Roseaux | epwtaxi | https://www.meshy.ai/posts/01a24ffa-ee01-76f5-8e4c-090565f862d9 |
| buisson | Buisson à fleurs blanches | cayceeb12 | https://www.meshy.ai/posts/0199770d-9f41-791b-aed7-c5f8c0c4a649 |
| cerisier | Cerisier en fleurs (printemps seulement) | luanjinghan1203 | https://www.meshy.ai/posts/japanese-sakura-01a048bf-8974-76da-8abe-00c7407143bd |
| pierres | Tas de pierres | jjjacek123 | https://www.meshy.ai/posts/simple-stone-pile-01a082cd-5796-756d-97fa-f46b5b66fc53 |
| souche | Souche brisée | cayceeb12 | https://www.meshy.ai/posts/0199767b-39d6-70a9-a532-56970fce25cd |
| tronc | Tronc mort à branches | RaBBIT_Studios | https://www.meshy.ai/posts/01a1218a-191e-71cc-b89f-29a8617ebc14 |

Allègement du 22/12/2026 (Colline à 12 ms sur le PC d'Hervé) : `pin`, `cedre`, `pinhaut`, `saule` ramenés à ≈ 20 000 facettes (`reduire.mjs`, écart de forme de 1 % au plus), sans carte de relief pour les pins.

Ajout du soir (Hervé, 22/12/2026) : `roseaux` (6 000 facettes), `buisson` (9 000), `cerisier` (20 000), tirés des originaux par `lire.py`, `allege.mjs <nom> <facettes> p 0.3` puis `emballe.py`. Teintes des herbes et des buissons selon la saison : `PLANTES` dans `src/ui/saisons.ts`.

Forêt (23/12/2026) : `souche2` (souche, « Old Tree Stump ») et `troncmousse` (tronc couché moussu, « Mossy Fallen Log »), 9 000 facettes chacun, tirés des originaux Meshy d'Hervé du 20/12/2026 ; pas du catalogue.

Pins refaits (Hervé, 23/12/2026 : de près, peinture floue, feuillage en paquets, tronc violet) : `cedre`, `pinhaut`, `pin` et `matsu` repartent des originaux (`lire.py` puis `pins.py`) : tronc et branches, cœur sombre du feuillage, puis bouquets d'aiguilles posés sur sa surface, couleur par sommet. Deux peintures communes dessinées par `aiguilles.py` : `aiguilles.webp` (bouquets, transparents) et `ecorce.webp`. 8 000 à 14 000 facettes au lieu de 20 000. `pinroche` aussi, sans son rocher (Hervé, 23/12/2026 : trop différent des nôtres) : seul l'arbre reste, coupé sous ses racines.

Jeune cèdre (Hervé, 23/12/2026 : des arbres plus petits sur les cases de forêt) : `cedre-jeune`, tiré de `cedre` par `tools/objets/catalogue/jeune.mjs` (4 246 facettes au lieu de 14 070).

Arbres du dehors (« Un pays partout », 23/12/2026) : `cedre-loin`, tiré de `cedre` par `node tools/objets/catalogue/jeune.mjs cedre cedre-loin 8 2.4 260` (1 717 facettes), pour les bois hors de la grille, loin ou tout petits.

Temple (24/12/2026) : `temple`, modèle Meshy d'Hervé (`kenbu/sources/objets-3d/lieux/temple.glb`, 6,9 millions de facettes), 50 000 facettes, peinture 2048 px : `lire.py`, `allege.mjs t 50000 p 0.5 -50` puis `emballe.py`.

Ferme et pont (24/12/2026) : `ferme` (3,5 millions de facettes, 40 000 gardées, peinture 2048 px) et `pont` (2,2 millions, 18 000 gardées, 1024 px), modèles Meshy d'Hervé : `lire.py`, `allege.mjs f 40000 n 0.5 -40` (`allege.mjs p 18000 n 0.5 -18`), `emballe.py`. Avec `n` au lieu de `p`, la peinture du chaume ne se déchire plus : à préférer pour les prochains bâtiments.

Fort d'Ōmi (26/12/2026) : `fort-porte` (42 000 facettes), `fort-tour` (24 000) et `fort-logis` (40 000), peinture 2048 px, modèles Meshy d'Hervé, même recette avec `n 0.5 -f` ; originaux dans `kenbu/sources/objets-3d/lieux/` du dossier du projet. Chargés seulement à la bataille du château. Le reste du fort (levée, palissades, barques, feux, lac) est dessiné par `src/ui/fortLac.ts`.

# Objets Meshy du décor PC

Originaux d'Hervé (18/12/2026) : dossier du projet `kenbu/objets-3d/` (versions `_texture`, 15 à 166 Mo).

1. Allègement (gltf-transform CLI v4) : `gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify-ratio R --simplify-error 0.02`
   (R : pin 0.006, bambou 0.01, rochers 0.004, lanterne 0.008, torii 0.007 ; rochers sans mousse du 18/12 au soir : dresse 0.005 (Standing_Rock),
   dalle 0.005 (Flat_Stone_Slab), falaise 0.004 (Tiered_Rock_Formation), ≈ 5 000 facettes chacun ;
   pins du 19/12 : pin2 0.0045 (Japanese_Black_Pine_3D), pin3 0.005 (Pine_Bonsai_Volumetric) ; leurs aiguilles résistent à la simplification,
   bake.ts garde alors les 36 000 plus grandes facettes (`MAX_FACES`)) ; troncs et plantes du 20/12 : tronc 0.0053 (Mossy_Fallen_Log),
   souche 0.0045 (Old_Tree_Stump), flotte 0.007 (Weathered_Driftwood_Branch), iris 0.0055, fougere 0.0042 (Fern_Plant_Clump),
   susuki 0.0024 (Japanese_Pampas_Grass_Clump, limité à 32 000 facettes : `MAX_BY`), peints avec une palette élargie (`PAL_FLORE`), puis `python3 strip-extras.py out.glb`
   (Meshy/trimesh range ~14 Mo de données inutiles dans `meshes[].extras`). Résultat dans `src/` ici.
2. Préparation pour le jeu : `node tools/objets/bake.mjs` (depuis la racine) écrit `src/assets/objets/*.json` :
   peinture « teintes de l'estampe » (`paintFace` dans `src/ui/objets3d.ts`), sommets entiers, une couleur par facette.
   Le jeu ne charge ni .glb (refusé à la mise en ligne), ni décodeur WebAssembly, ni adresse blob:/data: (bloqués par la page publiée).

## Figurines (pions du PC)

Originaux d'Hervé : dossier du projet `kenbu/figurines-3d/<rang>-<clan>/` (ex. `ashigaru-mitsuboshi`, version `_texture`).
1. Même allègement, mais plus fin (Hervé, 18/12/2026 : figurines trop floues) : `--texture-size 1024 --simplify-error 0.004` et un
   `--simplify-ratio` choisi pour garder ≈ 32 000 facettes (32000 / facettes de l'original, ex. 0.0273 pour 1,17 million), puis `strip-extras.py` ;
   enregistrer sous `src/<rang>-<clan>.glb` avec les clés du jeu : `roi`, `cavalier`, `soldat` et `hishi`, `mitsuboshi` (ex. `src/soldat-mitsuboshi.glb`).
2. `node tools/objets/bake.mjs soldat-mitsuboshi` (plusieurs noms possibles) écrit `src/assets/figurines/soldat-mitsuboshi.json`
   (sommets, coordonnées de texture, position des deux mains) et `soldat-mitsuboshi.webp` : la vraie texture Meshy, ravivée
   (couleurs plus saturées, sombres éclaircis : `TEX_SAT`, `TEX_GAMMA` dans `bake.ts`), pour que les couleurs des armures se voient.

## Armes (en main des figurines)

Originaux d'Hervé : `kenbu/armes-3d/<arme>/` (Meshy, couchées le long de x). Allègement `--texture-size 512 --simplify-ratio 0.02 --simplify-error 0.01`,
enregistrer sous `src/arme-<arme>.glb`, puis `node tools/objets/bake.mjs arme-katana …` écrit `src/assets/armes3d/<arme>.json` (arme debout,
pommeau en bas : `ARME_FLIP` dans `bake.ts` dit lesquelles retourner). Point de prise : `WEAPON_GRIP` dans `src/ui/figurines3d.ts`.

## Figurines animées (squelette Mixamo, 18/12/2026)

Hervé anime la figurine dans Meshy (Rig → Humanoid, squelette Mixamo, puis Animate) et dépose le `.glb` dans
`kenbu/figurines-animees/<daimyo|kiba-musha|ashigaru>-<clan>/` (dossier du projet). Préparation, sans navigateur :

```
python3 -I tools/objets/bake-anim.py <fichier.glb> src/assets/figurines-anim/<roi|cavalier|soldat>-<clan> \
  idle=Idle_11 walk=Walking attack=<coup> [shoot=Archery_Shot] hit=Hit_Reaction death=Dead
```

Sortie : `<nom>.json` (maillage, squelette, gestes à 20 images/s, rotations sur 16 bits, pistes immobiles retirées ;
les hanches restent sur la case, sauf un peu d'élan pour le coup et la chute) et `<nom>.webp` (texture 1024 ravivée).
Daimyō refaits par Hervé le 19/12/2026 : Hishi `idle=Idle_3`, Mitsuboshi `idle=Idle_11`, les deux `walk=Walking attack=Attack shoot=Archery_Shot_1 hit=Hit_Reaction death=Dead`.
Ashigaru (18/12/2026) : Hishi `idle=Idle_11 attack=Charged_Slash`, Mitsuboshi `idle=Idle_5 attack=Thrust_Slash`, les deux
`walk=Walking shoot=Archery_Shot_1 hit=Hit_Reaction death=Fall_Dead_from_Abdominal_Injury`.
Une figurine animée remplace la figurine fixe de son rang et de son clan (`src/ui/anim3d.ts`) ; `?anim=non` pour comparer.

### Figurines fines (21/12/2026)

Le fichier animé de Meshy n'a qu'environ 10 000 facettes. Pour une figurine plus fine, on garde son squelette et ses gestes
mais on prend la forme de l'original détaillé (`kenbu/figurines-3d/<rang>-<clan>/…_texture.glb`) :

```
gltf-transform weld original_texture.glb w.glb
gltf-transform simplify w.glb fine.glb --ratio 0.03 --error 0.004        # ≈ 60 000 facettes (les coutures bloquent en dessous)
python3 -I tools/objets/bake-anim.py <animé.glb> src/assets/figurines-anim/roi-hishi-hd <gestes comme ci-dessus> \
  hd=fine.glb haut=original_texture.glb
```

`hd.py` pose l'original sur la figurine animée (écart médian ≈ 1 mm), recopie les poids du squelette (point le plus proche
de la surface animée, sans prendre une facette tournée à l'envers), garde la peinture en 2048 px et écrit en plus
`<nom>-relief.webp`, la carte de relief calculée depuis l'original (même mise à plat : pas de rayons à lancer).
Le jeu charge `<nom>-hd` à la place de `<nom>` quand il existe (`animFiles` dans `anim3d.ts`) ; `?fines=non` pour comparer.
Faites le 21/12/2026 : daimyō Hishi et Mitsuboshi (`--ratio 0.03`, 60 000 et 65 000 facettes), ashigaru Hishi et Mitsuboshi
(`--ratio 0.05`, 49 000 et 59 000 facettes), mêmes gestes que ci-dessus. Environ 3 à 4 Mo par figurine (forme, peinture, relief),
contre 0,6 + 0,25 Mo avant. Captures avant/après : dossier du projet `kenbu/figurines-fines-2112/`.


# Objets Meshy du décor PC

Originaux d'Hervé (18/12/2026) : dossier du projet `kenbu/objets-3d/` (versions `_texture`, 15 à 166 Mo).

1. Allègement (gltf-transform CLI v4) : `gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify-ratio R --simplify-error 0.02`
   (R : pin 0.006, bambou 0.01, rochers 0.004, lanterne 0.008, torii 0.007), puis `python3 strip-extras.py out.glb`
   (Meshy/trimesh range ~14 Mo de données inutiles dans `meshes[].extras`). Résultat dans `src/` ici.
2. Préparation pour le jeu : `node tools/objets/bake.mjs` (depuis la racine) écrit `src/assets/objets/*.json` :
   peinture « teintes de l'estampe » (`paintFace` dans `src/ui/objets3d.ts`), sommets entiers, une couleur par facette.
   Le jeu ne charge ni .glb (refusé à la mise en ligne), ni décodeur WebAssembly, ni adresse blob:/data: (bloqués par la page publiée).

## Figurines (pions du PC)

Originaux d'Hervé : dossier du projet `kenbu/figurines-3d/<rang>-<clan>/` (ex. `ashigaru-mitsuboshi`, version `_texture`).
1. Même allègement, avec `--simplify-ratio 0.008` (≈ 9 000 facettes, 300 Ko), puis `strip-extras.py` ; enregistrer sous `src/<rang>-<clan>.glb`
   avec les clés du jeu : `roi`, `cavalier`, `soldat` et `hishi`, `mitsuboshi` (ex. `src/soldat-mitsuboshi.glb`).
2. `node tools/objets/bake.mjs soldat-mitsuboshi` (plusieurs noms possibles) écrit `src/assets/figurines/soldat-mitsuboshi.json` :
   couleurs de la texture réduites à 12 aplats, position des deux mains (pour l'arme, fabriquée par le code : `src/ui/figurines3d.ts`).

## Armes (en main des figurines)

Originaux d'Hervé : `kenbu/armes-3d/<arme>/` (Meshy, couchées le long de x). Allègement `--texture-size 512 --simplify-ratio 0.02 --simplify-error 0.01`,
enregistrer sous `src/arme-<arme>.glb`, puis `node tools/objets/bake.mjs arme-katana …` écrit `src/assets/armes3d/<arme>.json` (arme debout,
pommeau en bas : `ARME_FLIP` dans `bake.ts` dit lesquelles retourner). Point de prise : `WEAPON_GRIP` dans `src/ui/figurines3d.ts`.

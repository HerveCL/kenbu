# Objets Meshy du décor PC

Originaux d'Hervé (18/12/2026) : dossier du projet `kenbu/objets-3d/` (versions `_texture`, 15 à 166 Mo).

1. Allègement (gltf-transform CLI v4) : `gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify-ratio R --simplify-error 0.02`
   (R : pin 0.006, bambou 0.01, rochers 0.004, lanterne 0.008, torii 0.007), puis `python3 strip-extras.py out.glb`
   (Meshy/trimesh range ~14 Mo de données inutiles dans `meshes[].extras`). Résultat dans `src/` ici.
2. Préparation pour le jeu : `node tools/objets/bake.mjs` (depuis la racine) écrit `src/assets/objets/*.json` :
   peinture « teintes de l'estampe » (`paintFace` dans `src/ui/objets3d.ts`), sommets entiers, une couleur par facette.
   Le jeu ne charge ni .glb (refusé à la mise en ligne), ni décodeur WebAssembly, ni adresse blob:/data: (bloqués par la page publiée).

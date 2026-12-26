# Outils de la carte de campagne

`routes.py` calcule d'avance les routes dessinées sur la carte de campagne (`src/ui/carteRoutes.json`) :
chemin le plus facile entre chaque paire de provinces, par les vallées et les côtes, jamais par la mer.

```
python3 tools/campagne/routes.py chemin/vers/carte-agrandie.png
```

À relancer seulement si la carte change (nouvelle image de Gemini) : vérifier alors les positions des provinces (`P`, en pixels de l'image 1344 × 756).
Les images du jeu (`src/assets/campagne/`) sont tirées des images d'Hervé (`kenbu/sources/carte-campagne/` du dossier du projet) : carte et papier agrandis ×2, vignettes, rose des vents, échelle, rouleau, sceaux et kit découpés sur fond transparent, en WebP.

## Papier sans pli
`sans_pli.py` efface la bande brune du pli au milieu de `src/assets/campagne/papier.webp` (déjà fait le 22/12/2026 ; à relancer seulement si le papier est refait dans Gemini).

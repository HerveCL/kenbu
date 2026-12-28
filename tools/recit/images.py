"""Images de Kamon pour les pages du carnet (src/assets/recit/).
Originaux : kenbu/sources/personnages/kamon/ du dossier du projet ; prompts : kenbu/prompts/kamon-narrateur-gemini.md.
Usage : python3 tools/recit/images.py <dossier des originaux>. Le fond est ramené au blanc pur : la page le fond dans son papier."""
import sys
from pathlib import Path
from PIL import Image

SRC, SORTIE = Path(sys.argv[1]), Path(__file__).parents[2] / 'src/assets/recit'
IMAGES = {'ordre': 'kamon-2-ordre', 'lettres': 'kamon-3-lettres-retouche', 'insigne': 'kamon-4-insigne', 'hauteur': 'kamon-6-commandement-retouche'}
for nom, fichier in IMAGES.items():
    im = Image.open(SRC / f'{fichier}.png').convert('RGB').resize((1400, 1128), Image.LANCZOS)
    coin = im.crop((2, 2, 60, 60))
    fond = [sorted(coin.getchannel(c).tobytes())[1500] - 3 for c in 'RGB']
    im = Image.merge('RGB', [im.getchannel(c).point([min(255, int(v * 255 / f)) for v in range(256)]) for c, f in zip('RGB', fond)])
    im.save(SORTIE / f'{nom}.webp', quality=86)

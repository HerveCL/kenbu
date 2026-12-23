"""Police des kanji (Shippori Mincho, licence OFL), réduite aux signes utilisés par le jeu.
À relancer quand un nouveau kanji apparaît dans le jeu (tests/polices.test.ts prévient) : python3 tools/polices/shippori.py"""
import re, urllib.parse, urllib.request
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
POLICES = RACINE / 'src/assets/polices'
NAVIGATEUR = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36'}  # sans lui, Google envoie un autre format


def lire(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=NAVIGATEUR), timeout=30).read()


textes = [RACINE / 'index.html', *(f for f in (RACINE / 'src').rglob('*') if f.suffix in ('.ts', '.css', '.json') and 'assets' not in f.parts)]
signes = ''.join(sorted(set(re.findall('[\u2010-\uffef]', ''.join(f.read_text('utf8') for f in textes)))))
css = lire('https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@600;800&text=' + urllib.parse.quote(signes)).decode()
for graisse, url in re.findall(r'font-weight: (\d+);.*?url\((.*?)\)', css, re.S):
    (POLICES / f'shippori-kanji-{graisse}.woff2').write_bytes(lire(url))
(POLICES / 'shippori-signes.txt').write_text(signes + '\n', 'utf8')
print(len(signes), 'signes')

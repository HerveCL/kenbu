"""Monte les films du menu « Règles du jeu » : curseur posé sur les images de film.mjs, vidéo WebM (VP9), image fixe et repères de phrases.
python3 tools/regles/monter.py <dossier de film.mjs> [scène…]   -> src/assets/regles/"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw
D, SCENES = sys.argv[1], sys.argv[2:] or ['but', 'placement', 'deplacement', 'combat', 'terrains']
S = 'src/assets/regles/'
FIXE = {'but': .52, 'placement': .75, 'deplacement': .3, 'combat': .5}  # image montrée quand le joueur demande moins de mouvements
TAILLE = (1080, 720)  # 3:2, comme dans la page ; ce qui dépasse des 1280 de large est coupé à parts égales
FLECHE = [(0, 0), (0, 29), (7, 23), (12, 34), (17, 32), (12, 21), (21, 21)]
rep = json.load(open(S + 'films.json')) if os.path.exists(S + 'films.json') else {}
for s in SCENES:
    f = json.load(open(f'{D}/{s}/film.json')); img = lambda i: Image.open(f'{D}/{s}/{i:03d}.jpg').convert('RGB')
    if s == 'terrains':
        for i, k in enumerate(['plaine', 'bambou', 'colline', 'riziere']):
            x, y, _ = f['curseur'][i]; w, h = 480, 360
            x0, y0 = max(0, min(1280 - w, x - w / 2)), max(0, min(720 - h, y - h * .58)); img(i).crop((int(x0), int(y0), int(x0) + w, int(y0) + h)).save(f'{S}terrain-{k}.webp', quality=84)
        continue
    dx = (1280 - TAILLE[0]) // 2 if s != 'placement' and s != 'deplacement' else 60; images = []
    for i, c in enumerate(f['curseur']):
        m = img(i)
        if c:
            x, y, appui = c; d = ImageDraw.Draw(m)
            if appui: d.ellipse((x - 24, y - 24, x + 24, y + 24), outline=(243, 234, 210), width=4)
            d.polygon([(x + a, y + b) for a, b in FLECHE], fill=(250, 244, 228), outline=(26, 18, 12), width=2)
        images.append(m.crop((dx, 0, dx + TAILLE[0], TAILLE[1])))
    images[0].save(f'{S}{s}-debut.webp', quality=78)  # montrée pendant que le film se charge
    images[int(len(images) * FIXE[s])].save(f'{S}{s}.webp', quality=82)
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % TAILLE, '-r', '15', '-i', '-', '-c:v', 'libvpx-vp9', '-crf', '38', '-b:v', '0', '-row-mt', '1', '-cpu-used', '2', '-pix_fmt', 'yuv420p', f'{S}{s}.webm'], stdin=subprocess.PIPE)
    for m in images + [images[-1]] * 10: p.stdin.write(m.tobytes())
    p.stdin.close(); p.wait(); rep[s] = f['reperes']; print(s, len(images), 'images', os.path.getsize(f'{S}{s}.webm') // 1024, 'Ko')
json.dump(rep, open(S + 'films.json', 'w'))

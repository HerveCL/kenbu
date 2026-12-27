"""Coupe et égalise les bruitages choisis par Hervé (recette.txt) : python3 tools/sons/couper.py <dossier des originaux>
Écrit une seule bande, src/assets/sons/bruitages.mp3, et src/ui/sons.json : pour chaque extrait, sa place dans la bande,
sa durée et son moment le plus fort (pour caler le son sur le geste), en ms."""
import json, pathlib, subprocess, sys
import numpy as np
R = 44100
ici = pathlib.Path(__file__).parent; racine = ici.parent.parent
src = pathlib.Path(sys.argv[1]); out = racine / 'src/assets/sons'; out.mkdir(parents=True, exist_ok=True)
liste = {}; bande = []; place = 0; blanc = np.zeros(int(.12 * R), np.float32)
for l in (ici / 'recette.txt').read_text().splitlines():
    if not l.strip() or l[0] == '#': continue
    k, sid, ext, *reste = [x.strip() for x in l.split('|')]; lent = float(reste[0]) if reste else 1  # 0.68 : plus lent et plus grave d'un tiers
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', src / f'{sid}.mp3', '-af', 'highpass=f=35', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    tout = np.frombuffer(b, np.float32); liste.setdefault(k, [])
    for e in ext.split():
        d, f = map(float, e.split('-')); a = tout[int(d * R):int(f * R)].copy()
        if lent != 1: a = np.interp(np.arange(0, len(a) - 1, lent), np.arange(len(a)), a).astype(np.float32)
        fort = np.where(np.abs(a) > np.abs(a).max() * 10 ** (-38 / 20))[0]  # silences du début et de la fin
        a = a[max(0, fort[0] - 100):fort[-1] + 200]
        n = min(len(a) // 3, int((.5 if len(a) > 1.2 * R else .12) * R)); a[-n:] *= np.linspace(1, 0, n) ** 1.5; a[:80] *= np.linspace(0, 1, 80)
        q = min(len(a), int(.4 * R)); c = np.concatenate([[0], np.cumsum(a.astype(np.float64) ** 2)])
        a *= 10 ** (-17 / 20) / (np.sqrt((c[q:] - c[:-q]).max() / int(.4 * R)) + 1e-9)
        a *= min(1, .89 / np.abs(a).max())
        h = R // 100; env = np.sqrt((a[:len(a) // h * h].reshape(-1, h) ** 2).mean(1)); nom = f'{k}-{len(liste[k]) + 1}'
        liste[k].append({'f': nom, 't': round(place / R * 1000), 'd': round(len(a) / R * 1000), 'pic': int(env.argmax()) * 10})
        bande += [a.astype(np.float32), blanc]; place += len(a) + len(blanc)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', '112k', out / 'bruitages.mp3'], input=np.concatenate(bande).tobytes(), check=True)
(racine / 'src/ui/sons.json').write_text(json.dumps(liste, indent=0).replace('\n', '').replace('],', '],\n') + '\n')
print(sum(map(len, liste.values())), 'extraits')

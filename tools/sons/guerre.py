"""Compose le gros tambour de l'arrivée d'une bataille (C6), à partir de vrais coups CC0 de Freesound :
python3 tools/sons/guerre.py <dossier des originaux> <dossier de sortie>  → gros-2-un-seul-coup.mp3
Un seul coup d'un très grand tambour, très grave, qui résonne longtemps (choix d'Hervé, 26/12/2026). Il faut ffmpeg et numpy."""
import pathlib, subprocess, sys
import numpy as np
R = 44100; src, out = map(pathlib.Path, sys.argv[1:3])

def lire(n):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', src / f'{n}.mp3', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(b, np.float32).astype(np.float64); a = a[np.argmax(np.abs(a) > .06 * np.abs(a).max()):]
    return a / np.abs(a).max()

def ton(a, v): return np.interp(np.arange(0, len(a) - 1, v), np.arange(len(a)), a)  # v < 1 : plus grave et plus long

def grave(a, coupe):
    """Ne garde que le bas du son : aucun claquement."""
    F = np.fft.rfftfreq(len(a) * 2, 1 / R); return np.fft.irfft(np.fft.rfft(a, len(a) * 2) / (1 + (F / coupe) ** 4) ** .5, len(a) * 2)[:len(a)]

CAISSE = lire(235453)   # vraie grosse caisse d'orchestre, un seul coup, longue résonance
PEAU = lire(170803)     # la mailloche sur la peau
SOL = lire(268084)      # le sol qui tremble après le coup

def coup(v, coupe=420):
    """Un coup de très grand tambour. v : hauteur (1 = l'original)."""
    c, p, s = grave(ton(CAISSE, v), coupe), grave(ton(PEAU, v * .75), coupe), grave(ton(SOL, v), 160)
    c, s = c * np.exp(-np.arange(len(c)) / (1.1 * R)), s * np.exp(-np.arange(len(s)) / (.4 * R))   # un coup net, puis le vide
    a = np.zeros(max(map(len, (c, p, s))))
    for x, f in ((c, 1.), (p, .55), (s, .4)): a[:len(x)] += x / np.abs(x).max() * f
    a /= np.abs(a).max()
    return .6 * a + .4 * np.tanh(2.6 * a)   # un peu de grain au-dessus du grave, pour l'entendre aussi sur de petits haut-parleurs

def ecrire(nom, coups, duree, fondu):
    a = np.zeros(int((duree + 12) * R))
    for t, v, f in coups:
        i = int(t * R); c = coup(v) * f; j = max(0, i - int(.03 * R))
        a[j:i] *= np.linspace(1, .55, i - j); a[i:] *= .55; a[i:i + len(c)] += c[:len(a) - i]   # la main qui frappe arrête la peau
    a = a[:int(duree * R)]; q = int(fondu * R); a[-q:] *= np.linspace(1, 0, q) ** 1.5; a *= .9 / np.abs(a).max()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-af', 'highpass=f=28', '-b:a', '192k', out / f'{nom}.mp3'], input=a.astype(np.float32).tobytes(), check=True)

ecrire('gros-2-un-seul-coup', [(0, .66, 1)], 4.9, 2)

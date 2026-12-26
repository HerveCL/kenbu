"""Compose les roulements de tambours de guerre de l'arrivée d'une bataille (C6), à partir de vrais coups CC0 de Freesound :
python3 tools/sons/guerre.py <dossier des originaux> <dossier de sortie>  → guerre-1-emballement, guerre-2-charge, guerre-3-coeur (.mp3)
Il faut ffmpeg et numpy. Toujours le même résultat (hasard fixé)."""
import pathlib, subprocess, sys
import numpy as np
R = 44100; src, out = map(pathlib.Path, sys.argv[1:3]); rng = np.random.default_rng(7)

def lire(n, d=0, f=None):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', src / f'{n}.mp3', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(b, np.float32)[int(d * R):int(f * R) if f else None].astype(np.float64)
    a = a[np.argmax(np.abs(a) > .08 * np.abs(a).max()):].copy(); n = len(a) // 4; a[-n:] *= np.linspace(1, 0, n)
    return a / np.abs(a).max()

GRAND = lire(491278, 7.99, 9.8)   # taikos frappés ensemble
FUT = lire(687925)                # grand fût grave
SOL = lire(118650)                # coup très grave, qu'on sent plus qu'on n'entend
PEAU = lire(347126, 0, .6)        # claquement de la peau

def egal(a, points):
    """Règle la force selon la hauteur : points (Hz, dB)."""
    n = len(a) + R // 4; hz, db = zip(*points); F = np.fft.rfftfreq(n, 1 / R)
    b = np.fft.irfft(np.fft.rfft(a, n) * 10 ** (np.interp(np.log(F + 1), np.log(hz), db) / 20), n)[:len(a)]
    return b / np.abs(b).max()

FRAPPE = egal(FUT, [(20, -30), (70, -14), (120, 0), (400, 8), (1500, 10), (6000, 0)])  # nette aussi sur de petits haut-parleurs
PEAU = egal(PEAU, [(20, -40), (90, -20), (200, 0), (2500, 3), (9000, -8)])
SOL = egal(SOL, [(20, -20), (45, -3), (60, 0), (400, 6), (9000, 0)])

def ton(a, v): return np.interp(np.arange(0, len(a) - 1, v), np.arange(len(a)), a)  # v < 1 : plus grave et plus long

class Piste:
    def __init__(self, s): self.a = np.zeros(int((s + 4) * R)); self.fin = 0
    def pose(self, t, a, f):
        i = max(0, int(t * R)); self.a[i:i + len(a)] += a[:len(self.a) - i] * f
    def coup(self, t, f, v=1., mains=3, court=.16):
        """Un coup donné par plusieurs hommes, jamais tout à fait ensemble."""
        for _ in range(mains):
            dt, g, h = rng.uniform(-.011, .011), rng.uniform(.75, 1), v * rng.uniform(.94, 1.06)
            a = ton(FRAPPE, h); a = a[:int(court * 4 * R)] * np.exp(-np.arange(len(a[:int(court * 4 * R)])) / (court * R))
            self.pose(t + dt, a, .55 * f * g); self.pose(t + dt, ton(PEAU, .8 * h), .3 * f * g)
    def masse(self, t, f=1.):
        """Le grand coup : tous les tambours à la fois."""
        self.pose(t, ton(GRAND, .66), 3.4 * f); self.pose(t, ton(FRAPPE, .6), 2.2 * f); self.pose(t, ton(SOL, .85), 1.5 * f); self.pose(t, ton(PEAU, .6), 1.5 * f)
    def ecrire(self, nom, duree):
        a = self.a[:int(duree * R)]; n = int(1.6 * R)                       # écho court d'un camp en plein air
        echo = rng.normal(size=n) * np.exp(-np.arange(n) / (.22 * R)); echo = np.convolve(echo, np.ones(24) / 24, 'same'); echo /= np.sqrt((echo ** 2).sum())
        m = len(a) + n; a = a + .13 * np.fft.irfft(np.fft.rfft(a, m) * np.fft.rfft(echo, m), m)[:len(a)]
        a = np.tanh(1.25 * a / np.percentile(np.abs(a), 99.8)); q = int(.7 * R); a[-q:] *= np.linspace(1, 0, q) ** 1.5
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-af', 'highpass=f=32,alimiter=limit=0.9', '-b:a', '192k', out / f'{nom}.mp3'], input=(a * .85).astype(np.float32).tobytes(), check=True)

# 1. L'emballement (oroshi) : des coups espacés qui se resserrent jusqu'au roulement, un silence, puis tout le poids.
p = Piste(6); t, pas = 0., .5
while t < 3.25:
    k = t / 3.25; p.coup(t, .28 + .85 * k ** 1.6, .72 + .2 * k, 2 + round(2 * k), .2 - .1 * k)
    if pas > .3: p.pose(t, ton(SOL, .9), .5)
    t += pas; pas = max(.075, pas * .83)
p.masse(3.72, .72); p.ecrire('guerre-1-emballement', 5.4)

# 2. La charge : une cadence serrée et têtue, qui monte sans respirer, trois coups secs, puis la masse.
p = Piste(6); s = 60 / 158 / 4
for i in range(32):
    k = i / 32; fort = i % 16 in (0, 3, 6, 10, 12)
    p.coup(i * s, (.95 if fort else .34) * (.5 + .6 * k), .66 if fort else .98, 4 if fort else 2)
    if fort: p.pose(i * s, ton(SOL, 1), .6 * (.5 + .5 * k))
for j in range(3): p.coup((32 + 2 * j) * s, 1.25, .62, 5); p.pose((32 + 2 * j) * s, ton(SOL, 1), .8)
p.masse(39.5 * s, .72); p.ecrire('guerre-2-charge', 5.4)

# 3. Le cœur : deux battements sourds, de plus en plus pressés, un roulement qui enfle dessous, puis la masse.
p = Piste(6); t, pas = 0., .92
while t < 3.3:
    k = t / 3.3
    for d, f in ((0, 1), (.17 - .05 * k, .7)): p.pose(t + d, ton(SOL, .85), f * (.8 + .5 * k)); p.coup(t + d, f * (.5 + .5 * k), .55, 2)
    t += pas; pas *= .8
for u in np.arange(1.1, 3.4, .062): p.coup(u, .05 + .5 * ((u - 1.1) / 2.3) ** 2, .8, 2, .08)
p.masse(3.78, .72); p.ecrire('guerre-3-coeur', 5.4)

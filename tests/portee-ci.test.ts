import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error script sans types
import { morceaux, parties } from '../tools/ci/portee.mjs';

const M = (f: string[]) => morceaux(f) as { nom: string; essais: string; vues?: string }[];
describe('essais joués sur GitHub selon le changement', () => {
  it('décor, images, sons et textes : pas de parties complètes', () => {
    for (const f of ['CLAUDE.md', 'src/assets/objets/pin.json', 'src/ui/nature3d.ts', 'src/ui/son.ts', 'tools/objets/LISEZMOI.md']) expect(parties([f]), f).toBe(false);
  });
  it('règles, interface, essais, réglages ou fichier inconnu : tout', () => {
    for (const f of ['src/engine/board.ts', 'src/main.ts', 'src/style.css', 'src/ui/arena3d.ts', 'src/ui/campagne.ts', 'e2e/play.mjs', 'tools/ci/portee.mjs', '.github/workflows/ci.yml', 'package-lock.json', 'src/ui/nouveau.ts']) expect(parties(['CLAUDE.md', f]), f).toBe(true);
    expect(parties([])).toBe(true);
  });
  it('les tests rapides et chaque essai d’écran sont toujours joués, une seule fois', () => {
    const ecrans = readdirSync('e2e').filter(f => !['play.mjs', 'capture.mjs', 'serveur.mjs'].includes(f)).sort();
    for (const f of [['CLAUDE.md'], ['src/main.ts']]) {
      expect(M(f)[0].nom).toBe('regles');
      expect(M(f).filter(m => m.nom.startsWith('ecrans')).flatMap(m => m.essais.split(' ')).sort()).toEqual(ecrans);
    }
    expect((morceaux([], ['nouveau.mjs', 'campagne.mjs']) as { essais: string }[]).some(m => m.essais === 'nouveau.mjs')).toBe(true);
  });
  it('les morceaux des parties complètes couvrent toutes les vues de play.mjs', () => {
    const vues = JSON.parse(/const VUES = (\[[^\]]*\])/.exec(readFileSync('e2e/play.mjs', 'utf8'))![1].replaceAll("'", '"')) as string[];
    expect(M([]).flatMap(m => m.vues?.split(',') ?? []).sort()).toEqual([...vues].sort());
  });
  it('les essais les plus longs sont répartis : aucun morceau près des 30 minutes où GitHub l’arrête (23/12/2026)', () => {
    const ou = (essai: string) => M([]).find(m => m.essais.split(' ').includes(essai))!.nom;
    expect(ou('gains.mjs')).not.toBe(ou('menu.mjs'));
    expect(ou('campagne.mjs')).not.toBe(ou('gains.mjs'));
    // 01/01/2027 : hiver, lieux, menu et dix-huit dans le même morceau, 80 min, arrêté avant la fin
    expect(new Set(['hiver.mjs', 'dix-huit.mjs', 'recit.mjs'].map(ou)).size).toBe(3);
    expect(ou('lieux.mjs')).not.toBe(ou('menu.mjs'));
    expect(M([]).every(m => !m.vues?.includes(','))).toBe(true);
  });
});

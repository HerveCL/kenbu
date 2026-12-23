/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

const lire = (f: string) => readFileSync(f, 'utf8');
const fichiers = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => e.name === 'assets' ? [] : e.isDirectory() ? fichiers(`${d}/${e.name}`) : /\.(ts|css|json)$/.test(e.name) ? [`${d}/${e.name}`] : []);

it('la police embarquée contient tous les kanji du jeu (sinon : python3 tools/polices/shippori.py)', () => {
  const signes = new Set(lire('src/assets/polices/shippori-signes.txt'));
  const kanji = new Set(['index.html', ...fichiers('src')].flatMap(f => lire(f).match(/[\u3040-\u30ff\u3400-\u9fff]/g) ?? []));
  expect(kanji.size).toBeGreaterThan(50);
  expect([...kanji].filter(k => !signes.has(k))).toEqual([]);
});

it('le jeu démarre sans attendre un fichier venu d’internet', () => { // 23/12/2026 : une police Google qui ne répondait pas bloquait le chargement
  expect(lire('index.html').match(/<(link|script)[^>]*https?:[^>]*>/g)).toBeNull();
});

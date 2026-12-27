import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PARTS, cacher, nomCarte } from '../src/ui/essaiPoids';

describe('mesure de ce qui pèse (F9)', () => {
  it('cache une part, puis remet chaque objet comme il était', () => {
    const s = new THREE.Scene(), objets = new THREE.Group(), deja = new THREE.Mesh(), arbre = new THREE.Mesh(), herbe = new THREE.Mesh(); objets.name = 'objets'; herbe.name = 'herbesHautes'; deja.visible = false;
    objets.add(arbre, deja); s.add(objets, herbe); const rendre = cacher(s, PARTS.find(p => p[0] === 'arbres et rochers')![1]);
    expect([arbre.visible, deja.visible, herbe.visible]).toEqual([false, false, true]); rendre(); expect([arbre.visible, deja.visible, herbe.visible]).toEqual([true, false, true]);
  });
  it('nomme la carte graphique simplement', () => {
    expect(nomCarte('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe('NVIDIA GeForce RTX 3060');
    expect(nomCarte('ANGLE (Intel, Intel(R) UHD Graphics 630 (0x00003E92) Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe('Intel(R) UHD Graphics 630');
    expect(nomCarte('Mali-G78')).toBe('Mali-G78');
  });
});

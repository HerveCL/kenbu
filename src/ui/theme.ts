/* Ambiances de couleur de l'interface (essai demandé par Hervé le 13/12/2026 : trop de bruns partout).
   Un seul brun garde sa place : le bois du plateau. Le reste (fond, cadre, socle inférieur, sol) change avec l'ambiance.
   Choix : ?theme=laque|encre|pierre|brun dans l'adresse, gardé ensuite dans le navigateur. Données pures, testables. */
export type ThemeKey = 'brun' | 'laque' | 'encre' | 'pierre';
export interface Theme { name: string; bg3d: number; base3d: number; floor3d: number }
export const THEMES: Record<ThemeKey, Theme> = {
  brun: { name: 'Bois brûlé (actuel)', bg3d: 0x1b1814, base3d: 0x7d6a58, floor3d: 0x15110e },
  laque: { name: 'Laque noire', bg3d: 0x0e0d0d, base3d: 0x2a2626, floor3d: 0x080707 },
  encre: { name: 'Encre et indigo', bg3d: 0x14181f, base3d: 0x34405a, floor3d: 0x0d1016 },
  pierre: { name: 'Pierre', bg3d: 0x1d2023, base3d: 0x5d6266, floor3d: 0x121416 },
};
export const THEME_KEY = 'kenbu.theme';
/** Ambiance choisie par Hervé le 13/12/2026 : pierre (gris ardoise), le bois du plateau reste le seul brun. */
export const DEFAULT_THEME: ThemeKey = 'pierre';
export function pickTheme(search: string, stored: string | null): ThemeKey {
  const q = new URLSearchParams(search).get('theme');
  const k = (q || stored || DEFAULT_THEME) as ThemeKey;
  return k in THEMES ? k : DEFAULT_THEME;
}
export function currentTheme(): Theme {
  const k = (typeof document !== 'undefined' && document.documentElement.dataset.theme) as ThemeKey;
  return THEMES[k] || THEMES[DEFAULT_THEME];
}

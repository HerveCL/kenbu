/** Coups décisifs de l'atelier (F9 ; demande d'Hervé, 26/12/2026 : les essayer facilement) : chaque scène, avec des troupes qui la jouent vraiment en partie.
 *  Une nouvelle scène de `SCENES` (coupDecisif.ts) s'ajoute ici ; `tests/atelier.test.ts` le rappelle. */
import type { UnitType, WeaponKey } from '../engine/board';
import type { Scene } from './coupDecisif';

export interface Essai { id: string; nom: string; scene: Scene; qui: UnitType; arme: WeaponKey; contre: UnitType; /** cases entre les deux hommes */ loin?: number }
export const COUPS: { titre: string; essais: Essai[] }[] = [
  { titre: 'Au sabre', essais: [
    { id: 'duel', nom: 'Duel', scene: 'duel', qui: 'roi', arme: 'katana', contre: 'soldat' },
    { id: 'puissant', nom: 'Grand coup', scene: 'puissant', qui: 'roi', arme: 'nodachi', contre: 'hatamoto' },
    { id: 'descendant', nom: 'En travers', scene: 'descendant', qui: 'soldat', arme: 'katana', contre: 'roi' },
    { id: 'passe', nom: 'En passant', scene: 'passe', qui: 'soldat', arme: 'wakizashi', contre: 'soldat' },
    { id: 'genou', nom: 'À genoux', scene: 'genou', qui: 'hatamoto', arme: 'katana', contre: 'monomi' },
    { id: 'estoc', nom: 'Estocade', scene: 'estoc', qui: 'roi', arme: 'wakizashi', contre: 'roi' }] },
  { titre: 'Au kanabō', essais: [
    { id: 'kanabo', nom: 'Coup de pied', scene: 'kanabo', qui: 'soldat', arme: 'kanabo', contre: 'soldat' },
    { id: 'tour', nom: 'Tour complet', scene: 'tour', qui: 'soldat', arme: 'kanabo', contre: 'monomi' },
    { id: 'balayage', nom: 'Balayage', scene: 'balayage', qui: 'roi', arme: 'kanabo', contre: 'soldat' },
    { id: 'masse', nom: 'D’en haut', scene: 'masse', qui: 'hatamoto', arme: 'kanabo', contre: 'roi' }] },
  { titre: 'Au yumi', essais: [
    { id: 'fleche', nom: 'De profil', scene: 'fleche', qui: 'soldat', arme: 'yumi', contre: 'roi', loin: 3 },
    { id: 'flecheFace', nom: 'De face', scene: 'flecheFace', qui: 'roi', arme: 'yumi', contre: 'soldat', loin: 3 },
    { id: 'flecheGenoux', nom: 'Par-dessus l’épaule', scene: 'flecheGenoux', qui: 'monomi', arme: 'yumi', contre: 'hatamoto', loin: 3 }] },
  { titre: 'Éclaireur et cavalier', essais: [
    { id: 'bref', nom: 'Éclaireur, de face', scene: 'bref', qui: 'monomi', arme: 'wakizashi', contre: 'soldat' },
    { id: 'brefCote', nom: 'Éclaireur, de côté', scene: 'brefCote', qui: 'monomi', arme: 'wakizashi', contre: 'roi' },
    { id: 'cavalier', nom: 'Cavalier, de face', scene: 'bref', qui: 'cavalier', arme: 'katana', contre: 'soldat' },
    { id: 'cavalierCote', nom: 'Cavalier, de côté', scene: 'brefCote', qui: 'cavalier', arme: 'katana', contre: 'roi' }] },
];
export const ESSAIS = COUPS.flatMap(c => c.essais);

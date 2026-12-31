/* Kenbu – les années du clan (sept règles acceptées par Hervé, 26/12/2026), sans affichage.
 * Après la dernière bataille, gagnée ou perdue, le clan passe l'hiver à Mikawa : toutes les blessures guérissent, sauf les cicatrices, un homme peut demander à partir,
 * le trésor revient à 20 koku au plus, puis le joueur choisit qui repart au printemps, dans une levée de 6. Année gagnée : la suivante ;
 * année perdue : la même, sur une autre carte ; deux années perdues de suite, ou la quatrième gagnée : fin de la partie (finir, dans campaign.ts). */
import { type UnitType, type WeaponKey, LEVELS, TYPES, TYPE_KEYS, level, rng } from './board';
import { type Arme, confierA, equiper, ranger, rendre, surnomPour } from './armesClan';
import { type Campaign, type Hiver, type Member, type Pretendant, armeDuPartant, TRESOR_HIVER, capFor, join, kitsApres, makeMap, partis } from './campaign';
import { attendreJeune } from './maison';
import { changerVisage, nomLibre, pickPortrait, renommer, visages } from './names';
import { cleVisage, portraitPromu } from './personnages';
import { nouvelOrdre } from './ordre';
import { ADIEU, XP_PRETENDANT, bouger, niveau, oublier, renommee } from './renommee';

const cout = (l: Member[]) => l.reduce((a, m) => a + TYPES[m.type].cost, 0);
/** Tous les hommes du clan pendant l'hiver : ceux qui rentrent de la marche, puis ceux du village. */
export const hommes = (c: Campaign): Member[] => [...c.clan, ...(c.village || [])];
export const homme = (c: Campaign, cid: number): Member => { const m = hommes(c).find(x => x.cid === cid); if (!m) throw new Error('Cet homme n\'est plus au clan'); return m; };
const hiver = (c: Campaign): Hiver => { if (!c.hiver) throw new Error('Ce n\'est pas l\'hiver'); return c.hiver; };
/** Deux étoiles ou plus. */
export const veteran = (m: Member) => level(m.xp) >= 3;
/** L'entraînement (Hervé, 27/12/2026) : ce qu'un homme gagne à passer l'année à Mikawa, et ce qu'un ancien apprend à son élève. Une étoile ne se gagne qu'au combat. */
export const XP_VILLAGE = 2, XP_ELEVE = 3;
/** Expérience apprise sans combattre : elle s'arrête un point avant la prochaine étoile. Rend ce qui a vraiment été gagné. */
export function entrainer(m: Member, xp: number): number { const haut = LEVELS[level(m.xp)], gain = haut === undefined ? 0 : Math.max(0, Math.min(xp, haut - 1 - m.xp)); m.xp += gain; return gain; }
/** Morts de l'année qui s'achève. */
export const mortsDeLAnnee = (c: Campaign) => c.memorial.filter(d => !d.vieux);

export function entrerHiver(c: Campaign, gagnee: boolean, why?: string) {
  const entraines = (c.village || []).map(m => ({ cid: m.cid, xp: m.otage || m.repos || m.garde ? 0 : entrainer(m, XP_VILLAGE) })).filter(x => x.xp);
  c.clan.push(...(c.village || []).splice(0)); c.village = []; equiper(c);
  const gueris: Hiver['gueris'] = [];
  c.clan.forEach(m => { delete m.neuf; delete m.otage; delete m.chez; delete m.repos; delete m.garde; m.wounds.forEach(w => { if (w !== 'cicatrice') gueris.push({ cid: m.cid, wound: w }); }); m.wounds = m.wounds.filter(w => w === 'cicatrice'); });
  const garde = Math.min(TRESOR_HIVER, c.koku), donne = c.koku - garde;
  c.koku = garde; c.kits = kitsApres(c.kits); c.porteurs = undefined; c.rest = undefined; c.scout = false; delete c.detour; delete c.nouvelles;
  const h: Hiver = c.hiver = { gagnee, ...(why ? { why } : {}), gueris, garde, donne, partent: [], ...(entraines.length ? { entraines } : {}) };
  if (c.maison) { const j = attendreJeune(c); if (j) h.jeune = j; }
  // un seul homme par hiver : un vétéran de deux étoiles ou plus (plus personne n'est encore blessé au printemps)
  const l = c.clan.filter(veteran);
  if (l.length) { const m = l[Math.floor(rng(c.seed * 97 + 13)() * l.length)]; h.adieu = { cid: m.cid, raison: 'veteran', homme: JSON.parse(JSON.stringify(m)) }; }
  h.partent = proposer(c);
}
/** Départ proposé : un taishō (celui qui menait l'armée d'abord), puis les plus aguerris que la levée permet. */
function proposer(c: Campaign): number[] {
  const rang = (m: Member) => (m.cid === c.lord ? 100 : 0) + m.xp - m.wounds.length * 3;
  const l = hommes(c).sort((a, b) => rang(b) - rang(a)), chef = l.find(m => m.type === 'roi'), out: Member[] = chef ? [chef] : [];
  const place = capFor(0) - (chef ? 0 : TYPES.roi.cost); // sans taishō, on garde sa place
  l.forEach(m => { if (m.type !== 'roi' && cout(out) + TYPES[m.type].cost <= place) out.push(m); });
  return out.map(m => m.cid);
}

// ---------- les adieux ----------
/** Jeunes que le partant peut former : ceux qui n'ont pas encore d'étoile, et à qui il a encore quelque chose à apprendre. */
export const eleves = (c: Campaign) => hommes(c).filter(m => m.xp < LEVELS[1] - 1 && m.cid !== c.hiver?.adieu?.cid);
/** Réponse du joueur, qu'il peut reprendre jusqu'au départ. `eleve` : celui qu'il forme ; null : le premier homme que le domaine enverra. */
export function repondre(c: Campaign, reponse: 'oui' | 'non', eleve: number | null = null) {
  const h = hiver(c), a = h.adieu; if (!a) throw new Error('Personne ne demande à partir');
  if (reponse === 'oui') { if (eleve !== null && !eleves(c).some(m => m.cid === eleve)) throw new Error('Il n\'a plus rien à apprendre à cet homme'); }
  if (a.avant === undefined) a.avant = renommee(c); c.renommee = a.avant; bouger(c, ADIEU[reponse]);
  a.reponse = reponse; a.eleve = reponse === 'oui' ? eleve : undefined;
  if (reponse === 'oui') h.partent = h.partent.filter(cid => cid !== a.cid);
  // l'arme de celui qui reste ne se confie plus ; celui qui part n'en reçoit pas
  h.armes = h.armes?.filter(x => (reponse === 'oui' ? x.cid !== a.cid : x.arme !== homme(c, a.cid).arme?.id));
}
/** Hommes entre lesquels choisir au printemps : tous, sauf celui dont on a accepté l'adieu. */
export const disponibles = (c: Campaign) => hommes(c).filter(m => !(c.hiver?.adieu?.reponse === 'oui' && c.hiver.adieu.cid === m.cid));

// ---------- les armes ----------
/** L'arme que laisse celui dont on accepte l'adieu, avec le surnom qu'elle gagne ; rien tant qu'il n'a pas de réponse. */
export function armeAdieu(c: Campaign): Arme | null {
  const a = c.hiver?.adieu; if (a?.reponse !== 'oui') return null;
  const m = homme(c, a.cid); if (!m.arme) return null;
  const x: Arme = JSON.parse(JSON.stringify(m.arme)), nom = surnomPour(c, x, m.xp, { saison: 'hiver' });
  if (nom) x.surnom = nom; return rendre(x, { quoi: 'adieu', annee: c.annee || 1 });
}
/** Armes que le joueur peut confier cet hiver : celles du râtelier, et celle de l'homme qui part. */
export const aConfier = (c: Campaign): Arme[] => { const a = armeAdieu(c); return [...(a ? [a] : []), ...(c.ratelier || [])]; };
/** À qui cette arme est confiée pour le printemps (cid) ; null : elle reste au râtelier. */
export const confieeA = (c: Campaign, arme: number) => c.hiver?.armes?.find(x => x.arme === arme)?.cid ?? null;
/** Armes de l'année qui attendent encore une main : celles des morts, celles qu'on a prises, celle de l'homme qui part ; ni confiées, ni laissées au râtelier par le joueur. */
export function aDonner(c: Campaign): Arme[] {
  const an = new Set<number | undefined>([armeAdieu(c)?.id, ...mortsDeLAnnee(c).map(d => d.arme), ...(c.chroniques?.at(-1)?.faits || []).flatMap(f => f.armes || [])]);
  return aConfier(c).filter(a => an.has(a.id) && confieeA(c, a.id) === null && !c.hiver?.laissees?.includes(a.id));
}
/** L'arme qu'un homme portera au printemps : celle qu'on lui confie, sinon la sienne. */
export const armeDe = (c: Campaign, m: Member): Arme | undefined => { const x = c.hiver?.armes?.find(y => y.cid === m.cid); return (x && aConfier(c).find(a => a.id === x.arme)) || m.arme; };
/** Confie une arme à un homme, ou la remet au râtelier (null). Une arme par homme, un homme par arme ; repris autant de fois qu'on veut jusqu'au départ. */
export function confier(c: Campaign, arme: number, cid: number | null) {
  const h = hiver(c); if (!aConfier(c).some(a => a.id === arme)) throw new Error('Cette arme n\'est pas au râtelier');
  if (cid !== null && !disponibles(c).some(m => m.cid === cid)) throw new Error('Cet homme n\'est plus au clan');
  h.armes = (h.armes || []).filter(x => x.arme !== arme && x.cid !== cid);
  h.laissees = [...(h.laissees || []).filter(x => x !== arme), ...(cid === null ? [arme] : [])];
  if (cid !== null) h.armes.push({ arme, cid });
}
/** Le printemps : celui qui part laisse son arme, puis chacun prend celle qu'on lui confie ; la sienne va au râtelier si elle le mérite. */
function distribuer(c: Campaign, parti: Member | null) {
  const an = c.annee || 1, l = c.hiver!.armes || [];
  if (parti?.arme) armeDuPartant(c, parti, 'hiver', true);
  l.forEach(({ arme, cid }) => {
    const m = hommes(c).find(x => x.cid === cid), i = (c.ratelier || []).findIndex(a => a.id === arme); if (!m || i < 0 || (m.neuf && !c.maison && !c.hiver!.partent.includes(cid))) return;
    const [a] = c.ratelier!.splice(i, 1); if (m.arme) ranger(c, m.arme, m.xp, { quoi: 'change', annee: an });
    confierA(a, m, c.hiver!.gagnee ? an + 1 : an);
  });
}

// ---------- le départ ----------
export const partants = (c: Campaign) => disponibles(c).filter(m => hiver(c).partent.includes(m.cid));
export const leveeDepart = (c: Campaign) => cout(partants(c));
export const placeDepart = (c: Campaign) => capFor(0) - leveeDepart(c);
/** Fait partir un homme, ou le laisse au village. */
export function choisir(c: Campaign, cid: number) {
  const h = hiver(c), m = disponibles(c).find(x => x.cid === cid); if (!m) throw new Error('Cet homme n\'est plus au clan');
  if (h.partent.includes(cid)) { h.partent = h.partent.filter(x => x !== cid); return; }
  if (TYPES[m.type].cost > placeDepart(c)) throw new Error('La levée ne suffit pas : laisse d\'abord un homme au village');
  h.partent.push(cid);
}
/** Les prétendants (Hervé, 27/12/2026 : des hommes, pas des boutons) : un homme neuf par troupe, avec son visage et son nom, connus avant de le prendre.
 * Jamais un homme du clan, un mort ni un retraité ; celui qu'on prend est remplacé par un autre de la même troupe. */
export function pretendants(c: Campaign): Pretendant[] {
  const h = hiver(c); if (c.maison) return []; // un clan de dix-huit hommes ne se complète pas
  const P = (h.pretendants ||= {});
  // bonne renommée : l'un d'eux, jamais un taishō, a déjà une étoile
  if (!h.aguerri && niveau(c) === 'bonne') { const l = TYPE_KEYS.filter(t => t !== 'roi'); h.aguerri = l[Math.floor(rng(c.seed * 83 + 41)() * l.length)]; const p = P[h.aguerri]; if (p) p.xp = XP_PRETENDANT; }
  return TYPE_KEYS.map((type, i) => {
    const siens = [...hommes(c), ...TYPE_KEYS.flatMap(t => (t !== type && P[t] ? [P[t]!] : []))], pris = visages(siens), noms = siens.map(m => m.name), p = P[type];
    if (p && !pris.has(cleVisage(0, type, p.portrait)) && !noms.includes(p.name)) return p;
    const r = rng(c.seed * 19 + c.nextCid * 6151 + i * 37), portrait = pickPortrait(0, type, pris, r, visages(partis(c)));
    return (P[type] = { type, portrait, name: nomLibre(0, type, portrait, noms, r), ...(h.aguerri === type ? { xp: XP_PRETENDANT } : {}) });
  });
}
/** Le prétendant de cette troupe rejoint l'armée, gratuitement et sans expérience, comme au premier départ. */
export function appeler(c: Campaign, type: UnitType, weapon: WeaponKey = 'katana'): Member {
  const h = hiver(c); if (TYPES[type].cost > placeDepart(c)) throw new Error('La levée ne suffit pas');
  const p = pretendants(c).find(x => x.type === type)!, m = join(c, type, weapon, rng(c.seed * 19 + c.nextCid * 6151), p.name, p.portrait, p.xp || 0);
  if (p.xp) h.aguerri = 'pris'; m.neuf = true; h.partent.push(m.cid); delete h.pretendants![type]; pretendants(c);
  return m;
}
const nouveau = (c: Campaign, cid: number) => { hiver(c); const m = homme(c, cid); if (!m.neuf) throw new Error('Un guerrier qui a combattu garde son arme et son visage'); return m; };
/** Un homme neuf redevient prétendant : c'est lui qu'on retrouve, avec le visage et le nom qu'on lui a donnés. */
export function renvoyer(c: Campaign, cid: number) { const { type, name, portrait, xp } = nouveau(c, cid); (hiver(c).pretendants ||= {})[type] = { type, name, portrait, ...(xp ? { xp } : {}) }; if (xp) c.hiver!.aguerri = type; c.clan = c.clan.filter(m => m.cid !== cid); const h = c.hiver!; h.partent = h.partent.filter(x => x !== cid); h.armes = h.armes?.filter(x => x.cid !== cid); }
export function armer(c: Campaign, cid: number, weapon: WeaponKey) { nouveau(c, cid).weapon = weapon; const h = c.hiver!; h.armes = h.armes?.filter(x => x.cid !== cid); equiper(c); }
export function visageNouveau(c: Campaign, cid: number, portrait: number) {
  const m = nouveau(c, cid); changerVisage(m, portrait, [...hommes(c).filter(o => o !== m), ...partis(c).map(d => ({ type: d.type, portrait: d.portrait }))], rng(c.seed * 29 + cid * 103 + portrait));
  equiper(c);
}
export function nommerNouveau(c: Campaign, cid: number, nom: string): string { const m = nouveau(c, cid), n = renommer(m, nom, hommes(c).filter(o => o !== m)); equiper(c); return n; }
/** Le clan n'a plus aucun taishō : un survivant peut en prendre la place, comme pendant la marche, ou le domaine en envoie un. */
export const sansChef = (c: Campaign) => !!c.hiver && !disponibles(c).some(m => m.type === 'roi');
export function nommerHiver(c: Campaign, cid: number) {
  if (!sansChef(c)) throw new Error('Ton clan a déjà un taishō');
  const h = hiver(c), m = homme(c, cid); m.portrait = portraitPromu(m.type, m.portrait); m.type = 'roi';
  h.partent = [cid, ...h.partent.filter(x => x !== cid)];
  while (cout(partants(c)) > capFor(0)) h.partent.pop();
}
/** Pourquoi on ne peut pas encore partir ; chaîne vide : tout est prêt. */
export function empeche(c: Campaign): string {
  const h = hiver(c);
  if (h.adieu && !h.adieu.reponse) return `${h.adieu.homme.name} attend ta réponse.`;
  if (!partants(c).some(m => m.type === 'roi')) return 'Il faut un taishō pour mener l\'armée.';
  return '';
}
/** Le printemps : l'adieu s'applique, l'année suivante commence (la même si celle-ci est perdue) sur une nouvelle carte. */
export function partir(c: Campaign) {
  const non = empeche(c); if (non) throw new Error(non);
  const h = hiver(c), a = h.adieu, an = c.annee || 1, tous = hommes(c);
  if (a?.reponse === 'oui') {
    const vieux = homme(c, a.cid), e = tous.find(m => m.cid === a.eleve) || (c.maison ? undefined : tous.find(m => m.neuf)); // élève rendu au domaine : le premier homme envoyé le remplace
    (c.retires ||= []).push({ name: vieux.name, type: vieux.type, portrait: vieux.portrait });
    c.log.push(`${vieux.name} quitte l'armée.`);
    const gain = e ? entrainer(e, XP_ELEVE) : 0; if (gain) c.log.push(`${e!.name} a appris de ${vieux.name} : +${gain} XP.`);
  }
  distribuer(c, a?.reponse === 'oui' ? homme(c, a.cid) : null);
  const part = partants(c), reste = disponibles(c).filter(m => !part.includes(m)); // `part` lu avant de toucher aux listes
  c.clan = part; c.village = c.maison ? reste : reste.filter(m => !m.neuf);
  c.lord = (part.find(m => m.cid === c.lord && m.type === 'roi') || part.find(m => m.type === 'roi')!).cid;
  c.memorial.forEach(d => { d.vieux = true; });
  c.anciensChefs = [...(c.anciensChefs || []), ...Object.values(c.chefs || {}).flat()].slice(-CHEFS_RETENUS);
  c.annee = h.gagnee ? an + 1 : an;
  c.seed = (c.seed * 31 + 1009 + c.annees!.length * 7) % 99991 + 1;
  // la deuxième année a son histoire la première fois seulement : une année perdue se rejoue avec un autre enjeu, qui reste à écrire
  const ordre = c.annee === 2 && h.gagnee; c.ordre = ordre ? nouvelOrdre() : undefined;
  c.nodes = makeMap(c.seed, c.annees!.map(x => x.rival), false, ordre);
  oublier(c); c.path = []; c.step = 0; c.results = {}; c.chefs = undefined; c.recit = undefined; c.demandes = undefined; c.embuscades = undefined; c.hiver = undefined; c.kits = kitsApres(c.kits); c.porteurs = undefined;
  equiper(c);
  c.log.push(`Printemps de la ${ORDINAL[c.annee - 1]} année : ton clan reprend la route.`);
}
export const ORDINAL = ['première', 'deuxième', 'troisième', 'quatrième'];
/** Chefs ennemis qu'on ne revoit pas : assez pour deux années. Au-delà, il ne resterait plus de visage neuf. */
const CHEFS_RETENUS = 14;

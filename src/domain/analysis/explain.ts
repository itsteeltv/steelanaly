// Explication d'un coup à partir de faits vérifiables (docs/ARCHITECTURE.md §4.5) : variantes du
// moteur, matériel au terme de ces variantes, motifs tactiques reconnus sur l'échiquier.
// Fonctions pures, testées par tests/unit/explain.test.ts.
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { Color, Motif, Ply, Score } from '../types';

/**
 * Version des détecteurs. Une analyse enregistrée avec une autre version garde ses anciens motifs
 * dans sa synthèse : l'application propose de la mettre à jour (les calculs du moteur sont relus).
 */
export const DETECTORS_VERSION = 1;

/**
 * Certain : mat forcé, ou matériel perdu ou gagné au terme de la variante du moteur.
 * Probable : motif reconnu sur un coup de la variante (il peut ne pas être la raison principale).
 * Indicatif : simple écart d'évaluation, sans raison avancée.
 */
export type Certainty = 'certain' | 'probable' | 'indicatif';
export type FactKind = 'mat' | 'materiel' | 'couloir' | 'ecart' | PatternKind;
export type PatternKind = 'fourchette' | 'clouage' | 'enfilade' | 'decouverte' | 'sans_defense';

/** `value` : points de matériel en jeu pour un fait `materiel`. */
export interface Fact { kind: FactKind; certainty: Certainty; text: string; value?: number }
export interface Explanation { facts: Fact[]; threat: Motif | null }
export interface Pattern { kind: PatternKind; label: string; detail: string }

export const CERTAINTY: Record<Certainty, { label: string; help: string }> = {
  certain: { label: 'Certain', help: 'Démontré par la variante du moteur : mat forcé, ou matériel perdu ou gagné.' },
  probable: { label: 'Probable', help: 'Motif reconnu sur l\'échiquier dans la variante du moteur ; ce n\'est peut-être pas la seule raison.' },
  indicatif: { label: 'Indicatif', help: 'Écart d\'évaluation du moteur, sans raison identifiée par l\'application.' },
};

/* ---------------------------------------------------------------- pièces ---- */

const VAL: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const NAME: Record<PieceSymbol, string> = { p: 'pion', n: 'cavalier', b: 'fou', r: 'tour', q: 'dame', k: 'roi' };
const FEMININE = new Set<PieceSymbol>(['r', 'q']);
const NUM = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit'];
const SIDE: Record<Color, string> = { w: 'les Blancs', b: 'les Noirs' };
const TO_SIDE: Record<Color, string> = { w: 'aux Blancs', b: 'aux Noirs' };
const FILES = 'abcdefgh';

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');

/** « le cavalier blanc en c7 », « la dame noire en d5 ». */
function pieceAt(type: PieceSymbol, color: Color, sq: string): string {
  const f = FEMININE.has(type);
  return (f ? 'la ' : 'le ') + NAME[type] + ' ' + (color === 'w' ? (f ? 'blanche' : 'blanc') : (f ? 'noire' : 'noir')) + ' en ' + sq;
}

const indefinite = (t: PieceSymbol) => (FEMININE.has(t) ? 'une ' : 'un ') + NAME[t];

function joinFr(items: string[]): string {
  return items.length <= 1 ? items.join('') : items.slice(0, -1).join(', ') + ' et ' + items[items.length - 1];
}

/** « une dame et deux pions », de la plus forte pièce à la plus faible. */
function countPieces(types: PieceSymbol[]): string {
  const order: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];
  return joinFr(order.filter(t => types.includes(t)).map(t => {
    const n = types.filter(x => x === t).length;
    return n === 1 ? indefinite(t) : NUM[n] + ' ' + NAME[t] + 's';
  }));
}

/* ------------------------------------------------------- outils position ---- */

function play(ch: Chess, uci: string): Move | null {
  try {
    return ch.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return null;
  }
}

const sqOf = (f: number, r: number) => (FILES[f] + (r + 1)) as Square;
const defended = (ch: Chess, sq: Square, owner: Color) => ch.attackers(sq, owner).length > 0;

function piecesOf(ch: Chess, color: Color): { sq: Square; type: PieceSymbol }[] {
  return ch.board().flat().filter(x => x && x.color === color).map(x => ({ sq: x!.square, type: x!.type }));
}

/** Pièce placée sur `sq` prenable sans contrepartie : non défendue, ou attaquée par moins fort. */
function unsafe(ch: Chess, sq: Square, owner: Color): boolean {
  const piece = ch.get(sq);
  if (!piece) return false;
  const att = ch.attackers(sq, other(owner));
  if (!att.length) return false;
  return !defended(ch, sq, owner) || att.some(a => VAL[ch.get(a)!.type] < VAL[piece.type]);
}

const DIRS = { r: [[1, 0], [-1, 0], [0, 1], [0, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]] } as const;
const dirsOf = (t: PieceSymbol) => (t === 'r' ? DIRS.r : t === 'b' ? DIRS.b : t === 'q' ? [...DIRS.r, ...DIRS.b] : []);

/** Les deux premières pièces rencontrées depuis `from` dans une direction. */
function ray(ch: Chess, from: Square, [df, dr]: readonly number[]): { sq: Square; type: PieceSymbol; color: Color }[] {
  const out: { sq: Square; type: PieceSymbol; color: Color }[] = [];
  let f = FILES.indexOf(from[0]) + df, r = +from[1] - 1 + dr;
  while (f >= 0 && f < 8 && r >= 0 && r < 8 && out.length < 2) {
    const sq = sqOf(f, r), p = ch.get(sq);
    if (p) out.push({ sq, type: p.type, color: p.color });
    f += df; r += dr;
  }
  return out;
}

/* -------------------------------------------------------------- détecteurs ---- */
// Chacun reçoit la position après le coup (l'adversaire au trait) et le coup joué.

function fork(after: Chess, mv: Move): Pattern | null {
  const me = mv.color, type = mv.promotion ?? mv.piece;
  if (unsafe(after, mv.to, me)) return null;
  const targets = piecesOf(after, other(me)).filter(t =>
    after.attackers(t.sq, me).includes(mv.to) &&
    (t.type === 'k' || VAL[t.type] > VAL[type] || !defended(after, t.sq, other(me))));
  if (targets.length < 2 || !targets.some(t => VAL[t.type] >= 3)) return null;
  targets.sort((a, b) => VAL[b.type] - VAL[a.type]);
  return { kind: 'fourchette', label: 'Fourchette', detail: pieceAt(type, me, mv.to) + ' attaque ' + joinFr(targets.map(t => pieceAt(t.type, other(me), t.sq))) };
}

/**
 * Clouage (la pièce visée protège une pièce plus forte) et enfilade (la plus forte est devant).
 * Une pièce visée qui peut prendre la pièce attaquante n'annule le motif que si la prise gagne :
 * c'est le contrôle `unsafe` (attaquante non défendue, ou visée de moindre valeur).
 */
function lines(after: Chess, mv: Move): Pattern[] {
  const me = mv.color, type = mv.promotion ?? mv.piece, out: Pattern[] = [];
  if (unsafe(after, mv.to, me)) return out;
  for (const d of dirsOf(type)) {
    const [x, y] = ray(after, mv.to, d);
    if (!x || !y || x.color === me || y.color === me) continue;
    const S = pieceAt(type, me, mv.to), X = pieceAt(x.type, x.color, x.sq), Y = pieceAt(y.type, y.color, y.sq);
    if (x.type !== 'k' && VAL[x.type] >= 3 && VAL[y.type] > VAL[x.type])
      out.push({ kind: 'clouage', label: 'Clouage', detail: S + ' cloue ' + X + ' devant ' + Y });
    else if ((x.type === 'k' || VAL[x.type] > VAL[type]) && VAL[y.type] < VAL[x.type] && VAL[y.type] >= 3 &&
      (VAL[y.type] > VAL[type] || !defended(after, y.sq, y.color)))
      out.push({ kind: 'enfilade', label: 'Enfilade', detail: S + ' attaque ' + X + ', et derrière lui ' + Y });
  }
  return out;
}

function discovered(before: Chess, after: Chess, mv: Move): Pattern | null {
  if (mv.isKingsideCastle() || mv.isQueensideCastle()) return null;
  const me = mv.color;
  const hits = piecesOf(after, other(me)).flatMap(t => {
    const was = new Set(before.attackers(t.sq, me));
    return after.attackers(t.sq, me)
      .filter(s => s !== mv.to && !was.has(s))
      .map(s => ({ t, l: after.get(s)! , s }))
      .filter(({ l }) => 'brq'.includes(l.type))
      .filter(({ l }) => t.type === 'k' || (VAL[t.type] >= 3 && (VAL[t.type] > VAL[l.type] || !defended(after, t.sq, other(me)))));
  });
  if (!hits.length) return null;
  hits.sort((a, b) => VAL[b.t.type] - VAL[a.t.type]);
  const { t, l, s } = hits[0];
  return {
    kind: 'decouverte', label: t.type === 'k' ? 'Échec à la découverte' : 'Attaque à la découverte',
    detail: 'en quittant ' + mv.from + ', ' + (FEMININE.has(mv.piece) ? 'la ' : 'le ') + NAME[mv.piece] + ' ' + (me === 'w' ? (FEMININE.has(mv.piece) ? 'blanche' : 'blanc') : (FEMININE.has(mv.piece) ? 'noire' : 'noir')) +
      ' libère ' + pieceAt(l.type, me, s) + ', qui attaque ' + pieceAt(t.type, other(me), t.sq),
  };
}

/**
 * La prise d'une pièce non défendue, ou défendue mais prise par une pièce de moindre valeur.
 * Sur une reprise (`recapture`), la pièce reprise vient de prendre : « non défendue » n'apprend rien,
 * seule la prise par moins fort est retenue (la dame qui prend un pion et que le pion reprend).
 */
function looseCapture(before: Chess, mv: Move, recapture: boolean): Pattern | null {
  if (!mv.captured || VAL[mv.captured] < 3 || mv.isEnPassant()) return null;
  const victim = pieceAt(mv.captured, other(mv.color), mv.to);
  if (VAL[mv.piece] < VAL[mv.captured])
    return { kind: 'sans_defense', label: 'Pièce mal défendue', detail: victim + ' est pris' + (FEMININE.has(mv.captured) ? 'e' : '') + ' par ' + indefinite(mv.piece) + ', de moindre valeur' };
  if (!recapture && !defended(before, mv.to, other(mv.color)))
    return { kind: 'sans_defense', label: 'Pièce sans défense', detail: victim + ' n\'est défendu' + (FEMININE.has(mv.captured) ? 'e' : '') + ' par aucune pièce' };
  return null;
}

/**
 * Motifs du coup `uci` joué depuis `fen`, du plus fort au plus faible. `recapture` : le coup reprend
 * sur la case de la prise précédente ; `'ignore'` écarte toute prise de pièce (une reprise ordinaire).
 */
export function patternsOf(fen: string, uci: string, opt: { recapture?: boolean | 'ignore' } = {}): Pattern[] {
  const before = new Chess(fen), after = new Chess(fen);
  const mv = play(after, uci);
  if (!mv) return [];
  return [fork(after, mv), discovered(before, after, mv), ...lines(after, mv), opt.recapture === 'ignore' ? null : looseCapture(before, mv, !!opt.recapture)]
    .filter((p): p is Pattern => !!p);
}

/** Mat du couloir : roi maté sur sa première rangée par une tour ou une dame sur cette rangée, enfermé par ses pièces. */
export function isBackRankMate(ch: Chess): boolean {
  if (!ch.isCheckmate()) return false;
  const loser = ch.turn(), rank = loser === 'w' ? 0 : 7, front = loser === 'w' ? 1 : 6;
  const k = ch.findPiece({ type: 'k', color: loser })[0];
  if (!k || +k[1] - 1 !== rank) return false;
  const checkers = ch.attackers(k, other(loser));
  if (checkers.length !== 1) return false;
  const c = ch.get(checkers[0])!;
  if (!'rq'.includes(c.type) || +checkers[0][1] - 1 !== rank) return false;
  const f = FILES.indexOf(k[0]);
  return [f - 1, f, f + 1].filter(x => x >= 0 && x < 8).every(x => ch.get(sqOf(x, front))?.color === loser);
}

/* -------------------------------------------------------- matériel ---- */

export interface MaterialLine {
  /** Variation du bilan matériel (pion = 1) pour `me`, entre le départ et la dernière position réglée. */
  delta: number;
  /** Indice du dernier coup de la variante où le matériel est réglé ; -1 : dès le départ. */
  settled: number;
  /** Pièces prises à `me` et par `me` jusque-là. */
  lost: PieceSymbol[];
  won: PieceSymbol[];
  promoted: { me: boolean }[];
  moves: Move[];
}

/**
 * Le bilan est lu dans les dix premiers demi-coups de la variante au plus : au-delà, la suite du
 * moteur est trop lointaine pour être présentée comme certaine, et le texte devient illisible.
 */
export const MATERIAL_HORIZON = 10;

const balance = (ch: Chess, me: Color) =>
  ch.board().flat().reduce((s, x) => (!x || x.type === 'k' ? s : s + (x.color === me ? VAL[x.type] : -VAL[x.type])), 0);

/**
 * Le matériel est réglé quand le camp au trait n'est pas en échec, ne peut pas reprendre sur la case
 * de la dernière prise, et n'a aucune prise gagnante ni promotion à jouer.
 */
function isSettled(ch: Chess, last: Move | null): boolean {
  if (ch.inCheck()) return false;
  return !ch.moves({ verbose: true }).some(m =>
    m.promotion || (m.captured && ((last?.captured && m.to === last.to) || VAL[m.captured] > VAL[m.piece] || !defended(ch, m.to, other(m.color)))));
}

/** Bilan matériel au terme d'une variante UCI jouée depuis `fen`. `null` si son premier coup est illégal. */
export function materialLine(fen: string, pv: string[], me: Color): MaterialLine | null {
  const ch = new Chess(fen), start = balance(ch, me), moves: Move[] = [];
  let settled = -1, delta = 0;
  for (const uci of pv.slice(0, MATERIAL_HORIZON)) {
    const mv = play(ch, uci);
    if (!mv) break;
    moves.push(mv);
    if (isSettled(ch, mv)) { settled = moves.length - 1; delta = balance(ch, me) - start; }
  }
  if (!moves.length) return null;
  const upto = moves.slice(0, settled + 1);
  return {
    delta, settled, moves,
    lost: upto.filter(m => m.captured && m.color !== me).map(m => m.captured!),
    won: upto.filter(m => m.captured && m.color === me).map(m => m.captured!),
    promoted: upto.filter(m => m.promotion).map(m => ({ me: m.color === me })),
  };
}

/* ------------------------------------------------------------- formats ---- */

/** « 3...Nf6 4.Qxf7# » : variante UCI en notation algébrique numérotée, `max` demi-coups au plus. */
export function formatLine(fen: string, pv: string[], max = 8): string {
  const ch = new Chess(fen), out: string[] = [];
  let no = +fen.split(' ')[5] || 1;
  for (const uci of pv.slice(0, max)) {
    const turn = ch.turn(), mv = play(ch, uci);
    if (!mv) break;
    out.push(turn === 'w' ? no + '.' + mv.san : (out.length ? '' : no + '...') + mv.san);
    if (turn === 'b') no++;
  }
  return out.join(' ') + (pv.length > max && out.length === max ? ' …' : '');
}

/** Score du point de vue des blancs : « +0.30 », « #3 ». */
const fmtEval = (s: Score | null | undefined) =>
  !s ? '?' : s.mate !== undefined ? '#' + s.mate : (s.cp > 0 ? '+' : '') + (s.cp / 100).toFixed(2);

/** Pièces de `a` qui ne trouvent pas leur pareille dans `b` : le bilan net, sans les échanges. */
export function minus(a: PieceSymbol[], b: PieceSymbol[]): PieceSymbol[] {
  const rest = [...b];
  return a.filter(t => { const i = rest.indexOf(t); if (i < 0) return true; rest.splice(i, 1); return false; });
}

/**
 * « un cavalier contre un pion (2 points de matériel) ». `main` : ce que l'on décrit (pièces perdues,
 * ou gagnées) et la promotion qui va avec ; `back` : la contrepartie. Les pièces échangées s'annulent.
 */
function materialText(mainAll: PieceSymbol[], backAll: PieceSymbol[], mainPromo: string, backPromo: string, amount: number): string {
  const main = joinFr([countPieces(minus(mainAll, backAll)), mainPromo].filter(Boolean));
  const back = joinFr([countPieces(minus(backAll, mainAll)), backPromo].filter(Boolean));
  return (main || back) + (main && back ? ' contre ' + back : '') + ' (' + amount + ' point' + (amount > 1 ? 's' : '') + ' de matériel)';
}

const promo = (m: MaterialLine, mine: boolean) => {
  const n = m.promoted.filter(p => p.me === mine).length;
  return n ? (n === 1 ? 'une promotion' : NUM[n] + ' promotions') + (mine ? '' : ' adverse' + (n > 1 ? 's' : '')) : '';
};
const gainText = (m: MaterialLine) => materialText(m.won, m.lost, promo(m, true), promo(m, false), m.delta);
const lossText = (m: MaterialLine) => materialText(m.lost, m.won, promo(m, false), promo(m, true), -m.delta);

/* ------------------------------------------------------------ explication ---- */

const FAULTS = new Set(['imprecision', 'erreur', 'gaffe']);
/** Score du point de vue des blancs -> du point de vue du joueur (l'opération est sa propre inverse). */
const mover = (s: Score | null | undefined, c: Color): Score | null =>
  !s ? null : c === 'w' ? s : s.mate !== undefined ? { mate: -s.mate } : { cp: -s.cp };

type PlyLike = Pick<Ply, 'color' | 'san' | 'lan' | 'tag' | 'evBest' | 'evPlayed' | 'pvBest' | 'pvPlayed'>;

/**
 * Explication d'un demi-coup analysé par Stockfish 19 et suivants. `fen` : position avant le coup.
 * `prev` : le coup précédent de l'adversaire et la position d'avant ; s'il prenait une pièce, le
 * matériel est compté depuis là, pour qu'une reprise ne passe pas pour un gain. `null` : analyse sans
 * variantes (ancien moteur).
 */
export function explainPly(fen: string, p: PlyLike, prev?: { fen: string; lan: string } | null): Explanation | null {
  if (!p.pvBest?.length || !p.pvPlayed?.length || p.evBest === undefined || p.evPlayed === undefined) return null;
  const me = p.color, opp = other(me), fault = FAULTS.has(p.tag);
  const isBest = p.pvBest[0] === p.lan;
  const sb = mover(p.evBest, me), sp = mover(p.evPlayed, me);
  const facts: Fact[] = [];
  let threat: Motif | null = null;
  const fact = (kind: FactKind, certainty: Certainty, text: string, value?: number) =>
    facts.push({ kind, certainty, text: text.replace(/ …\./g, ' …'), ...(value !== undefined && { value }) });

  const afterFen = (() => { const c = new Chess(fen); play(c, p.lan); return c.fen(); })();
  const bestLine = (max?: number) => formatLine(fen, p.pvBest!, max);
  const bestSan = formatLine(fen, p.pvBest.slice(0, 1));
  const endOf = (startFen: string, pv: string[]) => { const c = new Chess(startFen); for (const u of pv) if (!play(c, u)) break; return c; };
  const couloir = (startFen: string, pv: string[]) => {
    const end = endOf(startFen, pv);
    if (isBackRankMate(end))
      fact('couloir', 'probable', 'Mat du couloir : ' + pieceAt('k', end.turn(), end.findPiece({ type: 'k', color: end.turn() })[0]) + ' est enfermé sur sa première rangée par ses propres pièces.');
  };

  // 1. Mats : démontrés par le moteur, donc certains.
  if (sp?.mate !== undefined && sp.mate < 0) {
    const np = -sp.mate, line = formatLine(afterFen, p.pvPlayed.slice(1), 12);
    if (sb?.mate !== undefined && sb.mate < 0) {
      const nb = -sb.mate;
      fact('mat', 'certain', 'Le mat était déjà inévitable : ' + line + '.' + (nb > np ? ' ' + bestSan + ' le retardait : mat en ' + nb + ' au lieu de ' + np + '.' : ''));
    } else {
      fact('mat', 'certain', 'Après ' + p.san + ', ' + SIDE[opp] + ' matent en ' + np + ' : ' + line + '.');
      if (fault) threat = 'mat';
    }
    couloir(fen, p.pvPlayed);
  } else if (sb?.mate !== undefined && sb.mate > 0 && !(sp?.mate !== undefined && sp.mate > 0)) {
    const mates = endOf(fen, p.pvBest.slice(0, 1)).isCheckmate();
    fact('mat', 'certain', mates ? bestSan + ' matait immédiatement.' : bestSan + ' forçait le mat en ' + sb.mate + ' : ' + bestLine(12) + '.');
    if (fault) threat = 'mat_manque';
    couloir(fen, p.pvBest);
  } else if (sp?.mate !== undefined && sp.mate > 0) {
    if (endOf(fen, [p.lan]).isCheckmate()) fact('mat', 'certain', p.san + ' : échec et mat.');
    else if (!isBest && sb?.mate !== undefined && sb.mate > 0 && sb.mate < sp.mate)
      fact('mat', 'certain', p.san + ' garde un mat forcé, en ' + sp.mate + ' au lieu de ' + sb.mate + ' avec ' + bestSan + '.');
    else fact('mat', 'certain', p.san + ' force le mat en ' + sp.mate + ' : ' + formatLine(fen, p.pvPlayed, 12) + '.');
    couloir(fen, p.pvPlayed);
  }
  if (facts.length) return { facts, threat };

  // 2. Matériel au terme des variantes. Après une prise adverse, on compte depuis la position d'avant.
  let start = fen, lead: string[] = [], prevCapture: string | null = null;
  if (prev) {
    const c = new Chess(prev.fen), mv = play(c, prev.lan);
    if (mv?.captured) { start = prev.fen; lead = [prev.lan]; prevCapture = mv.to; }
  }
  const playedMove = new Chess(fen).move({ from: p.lan.slice(0, 2), to: p.lan.slice(2, 4), promotion: p.lan[4] });
  const mp = materialLine(start, [...lead, ...p.pvPlayed], me);
  const mb = isBest ? mp : materialLine(start, [...lead, ...p.pvBest], me);
  const shown = (m: MaterialLine, pv: string[]) => formatLine(fen, pv, Math.max(1, m.settled + 1 - lead.length));
  if (mp && mb) {
    // Perte et gain manqué : sur une faute seulement (sous 5 points, le moteur lui-même hésite).
    if (fault && !isBest && mb.delta - mp.delta >= 1 && mp.delta <= -1) {
      fact('materiel', 'certain', 'Dans la variante du moteur, ' + p.san + ' coûte ' + TO_SIDE[me] + ' ' + lossText(mp) + ' : ' + shown(mp, p.pvPlayed) + '.' +
        (mb.delta >= 0 ? ' Avec ' + bestSan + ', ' + (mb.delta > 0 ? 'ils gagnaient ' + gainText(mb) : 'ils ne perdaient rien') + '.' : ''), mb.delta - mp.delta);
      if (fault) threat = 'prise';
    } else if (fault && !isBest && mb.delta - mp.delta >= 1 && mb.delta >= 1) {
      fact('materiel', 'certain', bestSan + ' gagnait ' + gainText(mb) + ' : ' + shown(mb, p.pvBest) + '.', mb.delta - mp.delta);
      if (fault) threat = 'gain_manque';
    } else if (!fault && mp.delta >= 1) {
      fact('materiel', 'certain', 'Dans la variante du moteur, ' + p.san + ' gagne ' + gainText(mp) + ' : ' + shown(mp, p.pvPlayed) + '.', mp.delta);
    }
  }

  // 3. Motifs reconnus sur l'échiquier : probables (ils ne sont peut-être pas la seule raison).
  // `lastCapture` : case de la prise qui précède le premier coup de `pv`. Une prise sur la case de la
  // prise précédente est une reprise : pas de « pièce sans défense » pour elle.
  const motif = (prefix: string, startFen: string, pv: string[], idx: number[], lastCapture: string | null, onRecapture: true | 'ignore' = true) => {
    const c = new Chess(startFen);
    let capSq = lastCapture;
    for (let i = 0; i < pv.length && i <= Math.max(...idx); i++) {
      const f = c.fen();
      if (idx.includes(i)) {
        const found = patternsOf(f, pv[i], { recapture: pv[i].slice(2, 4) === capSq ? onRecapture : false })[0];
        if (found) {
          fact(found.kind, 'probable', prefix + (prefix ? found.label.toLowerCase() : found.label) + ' (' + formatLine(f, [pv[i]]) + ') : ' + found.detail + '.');
          return;
        }
      }
      const mv = play(c, pv[i]);
      if (!mv) return;
      capSq = mv.captured ? mv.to : null;
    }
  };
  if (fault) {
    motif('Réfutation — ', afterFen, p.pvPlayed.slice(1), [0, 2], playedMove.captured ? playedMove.to : null);
    if (!isBest) motif('Manqué — ', fen, p.pvBest, [0, 2], prevCapture);
  } else {
    motif('', fen, [p.lan], [0], prevCapture, 'ignore');
  }

  // 4. Rien de démontré ni de reconnu : l'écart du moteur, sans raison inventée.
  if (fault && !facts.length)
    fact('ecart', 'indicatif', 'Le moteur préfère ' + bestSan + ' (' + fmtEval(p.evBest) + ', contre ' + fmtEval(p.evPlayed) + ' après ' + p.san + ') : ' + bestLine(6) + '. ' +
      'Les variantes ne montrent ni perte de matériel ni motif tactique reconnu : l\'écart tient à des éléments de position que l\'application ne sait pas encore nommer.');

  return { facts, threat };
}

// Bilan d'une partie analysée : courbe d'évaluation, moment où la partie a basculé, moments
// décisifs, résumé en cinq questions. Fonctions pures, testées par tests/unit/review.test.ts.
import type { Color, Outcome, Ply, Summary } from '../types';
import { explainPly, type Explanation, type Fact } from './explain';
import * as M from './metrics';

/** Probabilité de gain des blancs (0-100) à chaque position, de la première à celle d'après le dernier coup. */
export function whiteCurve(plies: Ply[]): number[] {
  if (!plies.length) return [];
  const w = (cp: number, c: Color) => (c === 'w' ? M.winPct(cp) : 100 - M.winPct(cp));
  const last = plies[plies.length - 1];
  return [...plies.map(p => w(p.cpBefore, p.color)), w(last.cpAfter, last.color)];
}

/**
 * Position tenable : au moins 40 % de chances de gain (environ un pion de retard au plus). La partie
 * bascule au coup joué depuis la dernière position tenable du perdant.
 */
export const TENABLE = 40;

export type Turn =
  | { kind: 'coup'; ply: number }
  /** Position encore tenable à la fin : la partie s'est décidée autrement (temps, abandon…). */
  | { kind: 'hors_echiquier' }
  /** Nulle ou résultat inconnu : pas de perdant. */
  | { kind: 'aucun' };

/** `loser` : camp qui a perdu, `null` pour une nulle. */
export function turningPoint(plies: Ply[], loser: Color | null): Turn {
  if (!loser || !plies.length) return { kind: 'aucun' };
  const wl = whiteCurve(plies).map(w => (loser === 'w' ? w : 100 - w));
  let k = -1;
  wl.forEach((w, i) => { if (w >= TENABLE) k = i; });
  if (k === wl.length - 1) return { kind: 'hors_echiquier' };
  return k < 0 ? { kind: 'coup', ply: 0 } : { kind: 'coup', ply: k };
}

/** Erreurs et gaffes des deux camps, les plus coûteuses d'abord, cinq au plus, rangées dans l'ordre de la partie. */
export function decisiveMoments(plies: Ply[], max = 5): Ply[] {
  return plies.filter(p => p.tag === 'erreur' || p.tag === 'gaffe')
    .sort((a, b) => b.wpLoss - a.wpLoss).slice(0, max).sort((a, b) => a.n - b.n);
}

export interface Answer { q: string; a: string; ply: number | null }
export interface Review { curve: number[]; turn: Turn; moments: Ply[]; questions: Answer[]; explanations: (Explanation | null)[] }

const FAULTS = new Set(['imprecision', 'erreur', 'gaffe']);
const PHASE_NAME = { ouverture: "l'ouverture", milieu: 'le milieu de partie', finale: 'la finale' } as const;
const SIDE = { w: 'les Blancs', b: 'les Noirs' } as const;
const head = (p: Ply) => p.moveNo + (p.color === 'w' ? '.' : '...') + p.san;
const pct = (x: number) => Math.round(x) + ' %';
/** Le fait le plus sûr d'une explication, pour une réponse en une phrase. */
const topFact = (x: Explanation | null): Fact | null =>
  x?.facts.slice().sort((a, b) => ['certain', 'probable', 'indicatif'].indexOf(a.certainty) - ['certain', 'probable', 'indicatif'].indexOf(b.certainty))[0] ?? null;

/**
 * Bilan complet. `fens` : position avant chaque demi-coup. `color` : le joueur étudié ;
 * `outcome` : son résultat ; `reason` : cause de fin (code chess.com, voir `M.REASONS`).
 */
export function gameReview(plies: Ply[], fens: string[], color: Color, summary: Summary, ctx: { outcome: Outcome; reason: string }): Review {
  const explanations = plies.map((p, i) => fens[i] ? explainPly(fens[i], p, i ? { fen: fens[i - 1], lan: plies[i - 1].lan } : null) : null);
  const curve = whiteCurve(plies);
  const loser: Color | null = ctx.outcome === 'd' ? null : ctx.outcome === 'l' ? color : color === 'w' ? 'b' : 'w';
  const turn = turningPoint(plies, loser);
  const mine = plies.filter(p => p.color === color);
  const questions: Answer[] = [];

  // 1. Bascule
  if (turn.kind === 'coup') {
    const p = plies[turn.ply], before = loser === 'w' ? curve[turn.ply] : 100 - curve[turn.ply], after = loser === 'w' ? curve[turn.ply + 1] : 100 - curve[turn.ply + 1];
    const who = p.color === color ? 'ton coup' : 'le coup adverse';
    questions.push({ q: 'Où la partie a-t-elle basculé ?', ply: turn.ply,
      a: `Sur ${head(p)} (${who}) : ${SIDE[loser!]} passent de ${pct(before)} à ${pct(after)} de chances de gain et ne reviennent plus au-dessus de ${TENABLE} %.` +
        (FAULTS.has(p.tag) ? ' ' + (topFact(explanations[turn.ply])?.text ?? '') : '') });
  } else if (turn.kind === 'hors_echiquier') {
    questions.push({ q: 'Où la partie a-t-elle basculé ?', ply: null,
      a: `Pas sur l'échiquier : à la fin, ${SIDE[loser!]} gardaient au moins ${TENABLE} % de chances de gain. Cause de fin : ${M.REASONS[ctx.reason] ?? ctx.reason}.` });
  } else {
    const swing = plies.slice().sort((a, b) => b.wpLoss - a.wpLoss)[0];
    questions.push({ q: 'Où la partie a-t-elle basculé ?', ply: swing && swing.wpLoss >= M.THRESHOLDS.erreur ? swing.n : null,
      a: swing && swing.wpLoss >= M.THRESHOLDS.erreur
        ? `Partie nulle. Le plus grand écart : ${head(swing)}, qui coûte ${pct(swing.wpLoss)} de chances de gain à ${SIDE[swing.color]}.`
        : 'Partie nulle, sans faute de plus de ' + M.THRESHOLDS.erreur + ' points : elle est restée équilibrée.' });
  }

  // 2. Plus grosse faute
  const worst = mine.filter(p => FAULTS.has(p.tag)).sort((a, b) => b.wpLoss - a.wpLoss)[0];
  questions.push({ q: 'Quelle est ta plus grosse faute ?', ply: worst?.n ?? null,
    a: worst
      ? `${head(worst)} (${M.TAGS[worst.tag].label.toLowerCase()}, ${pct(worst.wpLoss)} de chances de gain perdues)` + (worst.best ? `, il fallait ${worst.best}` : '') + '. ' + (topFact(explanations[worst.n])?.text ?? '')
      : 'Aucune imprécision, erreur ni gaffe dans cette partie.' });

  // 3. Occasion manquée : mat ou gain de matériel démontré par la variante du meilleur coup
  const missed = mine.filter(p => ['mat_manque', 'gain_manque'].includes(explanations[p.n]?.threat ?? '')).sort((a, b) => b.wpLoss - a.wpLoss)[0];
  questions.push({ q: 'Quelle occasion as-tu manquée ?', ply: missed?.n ?? null,
    a: missed
      ? `${head(missed)} : ` + (explanations[missed.n]!.facts.find(f => f.kind === 'mat' || f.kind === 'materiel')?.text ?? '')
      : 'Aucun mat ni gain de matériel manqué, d\'après les variantes du moteur.' });

  // 4. Phase la plus coûteuse (au moins trois coups joués dans la phase)
  const phases = (Object.entries(summary.phases) as [keyof typeof PHASE_NAME, Summary['phases'][keyof Summary['phases']]][]).filter(([, ph]) => ph.n >= 3);
  const costly = phases.sort((a, b) => b[1].acpl - a[1].acpl)[0];
  questions.push({ q: 'Dans quelle phase as-tu perdu le plus ?', ply: null,
    a: costly
      ? `Dans ${PHASE_NAME[costly[0]]} : ${costly[1].acpl} centipions perdus par coup en moyenne sur ${costly[1].n} coups, ${costly[1].bad ? costly[1].bad + ' erreur' + (costly[1].bad > 1 ? 's' : '') + ' ou gaffe' + (costly[1].bad > 1 ? 's' : '') : 'aucune erreur ni gaffe'}.` +
        (phases.length > 1 ? ' Ailleurs : ' + phases.slice(1).map(([k, ph]) => `${PHASE_NAME[k]} ${ph.acpl}`).join(', ') + '.' : '')
      : 'Trop peu de coups par phase pour comparer.' });

  // 5. Ce qui a bien marché : meilleurs coups, et le plus beau coup démontré (mat ou gain de matériel)
  const best = mine.filter(p => p.tag === 'meilleur').length;
  const shine = mine.filter(p => !FAULTS.has(p.tag))
    .map(p => ({ p, f: explanations[p.n]?.facts.find(f => f.kind === 'mat' || f.kind === 'materiel') }))
    .filter(x => x.f)
    .sort((a, b) => (b.f!.kind === 'mat' ? 100 : b.f!.value ?? 0) - (a.f!.kind === 'mat' ? 100 : a.f!.value ?? 0) || a.p.n - b.p.n)[0];
  questions.push({ q: 'Qu\'est-ce qui a bien marché ?', ply: shine?.p.n ?? null,
    a: `${best} coup${best > 1 ? 's' : ''} sur ${mine.length} au niveau du premier choix du moteur.` +
      (shine ? ` Le coup le plus fort démontré : ${head(shine.p)}. ${shine.f!.text}` : ' Aucun gain de matériel ni mat démontré par tes coups.') });

  return { curve, turn, moments: decisiveMoments(plies), questions, explanations };
}

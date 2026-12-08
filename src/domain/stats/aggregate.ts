// Agrégations sur les parties stockées (sans moteur).
import type { Aggregate, Analysis, Game, Wld } from '../types';

const z = (): Wld => ({ n: 0, w: 0, l: 0, d: 0 });

export function aggregate(games: Game[]): Aggregate {
  const a: Aggregate = { ...z(), byColor: { w: z(), b: z() }, byClass: {}, lossReasons: {}, winReasons: {}, openings: new Map(), accSum: 0, accN: 0 };
  for (const g of games) {
    const op = a.openings.get(g.opening) ?? z();
    a.openings.set(g.opening, op);
    for (const t of [a, a.byColor[g.color], (a.byClass[g.timeClass] ??= z()), op]) { t.n++; t[g.outcome]++; }
    const bucket = g.outcome === 'w' ? a.winReasons : g.outcome === 'l' ? a.lossReasons : null;
    if (bucket) bucket[g.reason] = (bucket[g.reason] || 0) + 1;
    if (g.ccAccuracy != null) { a.accSum += g.ccAccuracy; a.accN++; }
  }
  return a;
}

/** Score en pourcentage : une nulle vaut une demi-victoire. */
export const scorePct = (t: Wld): number => (t.n ? 100 * (t.w + t.d / 2) / t.n : 0);

/** L'analyse à afficher pour une partie : moteur courant d'abord, puis la plus profonde. */
export function pickBest(list: Analysis[]): Analysis | null {
  return list.reduce<Analysis | null>((best, a) =>
    !best || (!a.legacy && best.legacy) || (!a.legacy === !best.legacy && a.depth > best.depth) ? a : best, null);
}

/** Une partie est à jour si ce moteur l'a déjà analysée au moins à cette profondeur. */
export const isAnalyzed = (list: Analysis[], gameId: string, engine: string, depth: number): boolean =>
  list.some(a => a.gameId === gameId && a.engine === engine && a.depth >= depth);

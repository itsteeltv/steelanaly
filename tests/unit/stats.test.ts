import { expect, test } from 'vitest';
import { aggregate, isAnalyzed, pickBest } from '../../src/domain/stats/aggregate';
import type { Analysis, Game } from '../../src/domain/types';

const game = (o: Partial<Game>): Game => ({
  id: 'x', source: 'chesscom', player: 'moi', color: 'w', outcome: 'w', reason: 'resigned',
  white: { name: 'moi', rating: 1500 }, black: { name: 'lui', rating: 1500 },
  endTime: 0, timeClass: 'blitz', opening: 'Italian Game', ccAccuracy: null, url: null, pgn: '', ...o,
});

test('compte les résultats par couleur, cadence, ouverture et cause', () => {
  const a = aggregate([
    game({ outcome: 'w', color: 'w', reason: 'checkmated', ccAccuracy: 90 }),
    game({ outcome: 'l', color: 'b', reason: 'timeout', timeClass: 'bullet', opening: 'Sicilian Defense', ccAccuracy: 70 }),
    game({ outcome: 'd', color: 'b', reason: 'stalemate' }),
  ]);
  expect([a.n, a.w, a.l, a.d]).toEqual([3, 1, 1, 1]);
  expect(a.byColor.w).toEqual({ n: 1, w: 1, l: 0, d: 0 });
  expect(a.byColor.b).toEqual({ n: 2, w: 0, l: 1, d: 1 });
  expect(a.byClass.bullet.l).toBe(1);
  expect(a.openings.get('Italian Game')).toEqual({ n: 2, w: 1, l: 0, d: 1 });
  expect(a.winReasons).toEqual({ checkmated: 1 });
  expect(a.lossReasons).toEqual({ timeout: 1 });
});

test('la précision chess.com n\'est moyennée que sur les parties qui en ont une', () => {
  const a = aggregate([game({ ccAccuracy: 90 }), game({ ccAccuracy: 70 }), game({ ccAccuracy: null })]);
  expect(a.accN).toBe(2);
  expect(a.accSum / a.accN).toBe(80);
});

const ana = (o: Partial<Analysis>): Analysis =>
  ({ gameId: 'g', engine: 'e', depth: 11, color: 'w', summary: {} as Analysis['summary'], createdAt: 0, ...o });

test('entre plusieurs analyses d\'une partie, on préfère le moteur courant puis la plus profonde', () => {
  const legacyDeep = ana({ engine: 'ancien', depth: 14, legacy: true });
  const shallow = ana({ depth: 8 });
  const deep = ana({ depth: 11 });
  expect(pickBest([legacyDeep, shallow, deep])).toBe(deep);
  expect(pickBest([legacyDeep])).toBe(legacyDeep);
  expect(pickBest([])).toBeNull();
});

test('une analyse Stockfish 19, même moins profonde, passe devant celles de l\'ancien moteur', () => {
  const oldDeep = ana({ engine: 'sf10-mv-asm', depth: 14 });
  const sf19 = ana({ engine: 'sf19-lite', depth: 12, engineName: 'Stockfish 19 Lite WASM' });
  const sf19Deep = ana({ engine: 'sf19-lite', depth: 20, engineName: 'Stockfish 19 Lite WASM' });
  expect(pickBest([oldDeep, sf19])).toBe(sf19);
  expect(pickBest([sf19, oldDeep, sf19Deep])).toBe(sf19Deep);
});

test("une partie est à jour si le même moteur l'a analysée au moins aussi profondément, analyse reprise comprise", () => {
  const list = [ana({ gameId: 'g', engine: 'sf', depth: 11, legacy: true })];
  expect(isAnalyzed(list, 'g', 'sf', 11)).toBe(true);
  expect(isAnalyzed(list, 'g', 'sf', 8)).toBe(true);
  expect(isAnalyzed(list, 'g', 'sf', 14)).toBe(false);
  expect(isAnalyzed(list, 'g', 'autre-moteur', 11)).toBe(false);
  expect(isAnalyzed(list, 'autre-partie', 'sf', 11)).toBe(false);
});

test('détecteurs de motifs : une analyse faite avec une autre version n\'est pas à jour, et passe après la plus récente', () => {
  const old = ana({ engine: 'sf19-lite', depth: 20, engineName: 'Stockfish 19 Lite WASM' });
  const fresh = ana({ engine: 'sf19-lite', depth: 16, engineName: 'Stockfish 19 Lite WASM', detectors: 1 });
  expect(isAnalyzed([old], 'g', 'sf19-lite', 16)).toBe(true);
  expect(isAnalyzed([old], 'g', 'sf19-lite', 16, 1)).toBe(false);
  expect(isAnalyzed([old, fresh], 'g', 'sf19-lite', 16, 1)).toBe(true);
  expect(isAnalyzed([fresh], 'g', 'sf19-lite', 20, 1)).toBe(false);
  expect(pickBest([old, fresh])).toBe(fresh);
});

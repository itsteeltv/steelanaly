// Le jeu de référence lui-même : parties légales, coups attendus présents.
import { Chess } from 'chess.js';
import { expect, test } from 'vitest';
import { MINIATURES, REAL, THEORY, label } from '../reference/reference';

test.each([...THEORY, ...MINIATURES, ...REAL].map(g => [g.name, g] as const))('%s : partie légale, coups attendus présents', (_, g) => {
  const c = new Chess();
  c.loadPgn(g.pgn);
  const labels = c.history({ verbose: true }).map((m, i) => label(Math.floor(i / 2) + 1, m.color, m.san));
  expect(labels.length).toBeGreaterThan(0);
  for (const e of g.expect ?? []) expect(labels).toContain(e.move);
});

test('douze parties réelles complètes', () => {
  expect(REAL).toHaveLength(12);
});

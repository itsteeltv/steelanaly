// Bilan d'une partie : courbe, bascule, moments décisifs, cinq questions.
import { Chess } from 'chess.js';
import { describe, expect, test } from 'vitest';
import * as M from '../../src/domain/analysis/metrics';
import * as R from '../../src/domain/analysis/review';
import type { Ply, Tag } from '../../src/domain/types';

/** Demi-coups à partir des évaluations des positions, du point de vue des blancs. */
function fromCurve(cps: number[], tags: Partial<Record<number, Tag>> = {}): Ply[] {
  return cps.slice(0, -1).map((cp, i): Ply => {
    const color = i % 2 === 0 ? 'w' : 'b', s = color === 'w' ? 1 : -1;
    const before = s * cp, after = s * cps[i + 1];
    return {
      n: i, moveNo: Math.floor(i / 2) + 1, color, san: 'x' + i, lan: '', from: '', to: '',
      cpBefore: before, cpAfter: after, cpLoss: Math.max(0, before - after), wpLoss: Math.max(0, M.winPct(before) - M.winPct(after)),
      tag: tags[i] ?? 'meilleur', best: null, bestFrom: null, bestTo: null, replySan: null, phase: 'milieu', secs: null, threat: null,
    };
  });
}

describe('courbe et bascule', () => {
  test('une valeur par position, du point de vue des blancs', () => {
    const c = R.whiteCurve(fromCurve([0, 300, -300]));
    expect(c).toHaveLength(3);
    expect(c[0]).toBeCloseTo(50, 6);
    expect(c[1]).toBeCloseTo(M.winPct(300), 6);
    expect(c[2]).toBeCloseTo(M.winPct(-300), 6);
  });

  test('la partie bascule au coup joué depuis la dernière position tenable du perdant', () => {
    const plies = fromCurve([20, 30, -10, -400, -450, -900]);
    expect(R.turningPoint(plies, 'w')).toEqual({ kind: 'coup', ply: 2 });
  });

  test('un redressement passager ne compte pas : c\'est la dernière position tenable', () => {
    const plies = fromCurve([20, -400, -50, -60, -500, -700]);
    expect(R.turningPoint(plies, 'w')).toEqual({ kind: 'coup', ply: 3 });
  });

  test('perdant encore tenable à la fin : la partie s\'est décidée hors de l\'échiquier', () => {
    expect(R.turningPoint(fromCurve([20, 10, 30, 0]), 'w')).toEqual({ kind: 'hors_echiquier' });
  });

  test('nulle : pas de bascule', () => {
    expect(R.turningPoint(fromCurve([20, -400]), null)).toEqual({ kind: 'aucun' });
  });

  test('moments décisifs : erreurs et gaffes seulement, les plus coûteuses, dans l\'ordre de la partie', () => {
    const plies = fromCurve([0, 0, 0, 0, 0, 0, 0, 0], { 1: 'gaffe', 3: 'imprecision', 4: 'erreur', 6: 'gaffe' });
    plies[1].wpLoss = 30; plies[4].wpLoss = 12; plies[6].wpLoss = 40; plies[3].wpLoss = 8;
    expect(R.decisiveMoments(plies).map(p => p.n)).toEqual([1, 4, 6]);
    expect(R.decisiveMoments(plies, 2).map(p => p.n)).toEqual([1, 6]);
  });
});

describe('cinq questions', () => {
  // Mat du berger vu par les Noirs : 3...Nf6 permet 4.Qxf7#.
  const c = new Chess();
  c.loadPgn('1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0');
  const hist = c.history({ verbose: true });
  const plies: Ply[] = hist.map((h, i) => {
    const nf6 = i === 5, mate = i === 6;
    const cp = mate ? M.MATE_CP : nf6 ? -30 : 30;
    return {
      n: i, moveNo: Math.floor(i / 2) + 1, color: h.color, san: h.san, lan: h.lan, from: h.from, to: h.to,
      cpBefore: cp, cpAfter: nf6 ? -M.MATE_CP : cp, cpLoss: nf6 ? 970 : 0, wpLoss: nf6 ? M.winPct(-30) - M.winPct(-M.MATE_CP) : 0,
      tag: nf6 ? 'gaffe' : 'meilleur', best: nf6 ? 'g6' : null, bestFrom: null, bestTo: null, replySan: null,
      phase: 'ouverture', secs: null, threat: nf6 ? 'mat' : null,
      evBest: nf6 ? { cp: 30 } : mate ? { mate: 1 } : { cp: h.color === 'w' ? 30 : -30 },
      evPlayed: nf6 || mate ? { mate: 1 } : { cp: h.color === 'w' ? 30 : -30 },
      pvBest: nf6 ? ['g7g6', 'h5f3'] : [h.lan], pvPlayed: nf6 ? ['g8f6', 'h5f7'] : [h.lan],
    };
  });
  const r = R.gameReview(plies, hist.map(h => h.before), 'b', M.summarize(plies, 'b'), { outcome: 'l', reason: 'checkmated' });

  test('cinq questions, dans l\'ordre', () => {
    expect(r.questions.map(q => q.q)).toEqual([
      'Où la partie a-t-elle basculé ?', 'Quelle est ta plus grosse faute ?', 'Quelle occasion as-tu manquée ?',
      'Dans quelle phase as-tu perdu le plus ?', 'Qu\'est-ce qui a bien marché ?',
    ]);
  });

  test('la bascule et la plus grosse faute sont 3...Nf6, avec le mat démontré', () => {
    expect(r.turn).toEqual({ kind: 'coup', ply: 5 });
    expect(r.questions[0].ply).toBe(5);
    expect(r.questions[0].a).toMatch(/^Sur 3\.\.\.Nf6 \(ton coup\) : les Noirs passent de \d+ % à \d+ %/);
    expect(r.questions[0].a).toMatch(/les Blancs matent en 1 : 4\.Qxf7#/);
    expect(r.questions[1].ply).toBe(5);
    expect(r.questions[1].a).toMatch(/^3\.\.\.Nf6 \(gaffe, \d+ % de chances de gain perdues\), il fallait g6\. Après Nf6, les Blancs matent en 1/);
  });

  test('sans occasion manquée, la réponse le dit ; la phase et les meilleurs coups sont comptés', () => {
    expect(r.questions[2]).toEqual({ q: 'Quelle occasion as-tu manquée ?', ply: null, a: 'Aucun mat ni gain de matériel manqué, d\'après les variantes du moteur.' });
    expect(r.questions[3].a).toMatch(/^Dans l'ouverture : \d+ centipions perdus par coup en moyenne sur 3 coups, 1 erreur ou gaffe\.$/);
    expect(r.questions[4].a).toMatch(/^2 coups sur 3 au niveau du premier choix du moteur\./);
  });

  test('les moments décisifs et une explication par demi-coup', () => {
    expect(r.moments.map(p => p.san)).toEqual(['Nf6']);
    expect(r.explanations).toHaveLength(plies.length);
    expect(r.curve).toHaveLength(plies.length + 1);
  });

  test('vu par les Blancs : le coup qui mate est le coup le plus fort démontré', () => {
    const w = R.gameReview(plies, hist.map(h => h.before), 'w', M.summarize(plies, 'w'), { outcome: 'w', reason: 'win' });
    expect(w.questions[4].ply).toBe(6);
    expect(w.questions[4].a).toMatch(/Le coup le plus fort démontré : 4\.Qxf7#\. Qxf7# : échec et mat\./);
    expect(w.questions[1].a).toBe('Aucune imprécision, erreur ni gaffe dans cette partie.');
  });
});

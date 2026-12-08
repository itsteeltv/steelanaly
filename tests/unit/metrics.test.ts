import { describe, expect, test } from 'vitest';
import * as M from '../../src/domain/analysis/metrics';
import type { Ply } from '../../src/domain/types';

const ply = (o: Partial<Ply> = {}): Ply => ({
  n: 0, moveNo: 1, color: 'w', san: 'Nf3', lan: 'g1f3', from: 'g1', to: 'f3',
  cpBefore: 0, cpAfter: 0, cpLoss: 0, wpLoss: 0, tag: 'bon',
  best: null, bestFrom: null, bestTo: null, replySan: null,
  phase: 'milieu', secs: 20, threat: null, ...o,
});

describe('conversion des scores', () => {
  test('les centipions sont bornés et les mats ramenés à la borne', () => {
    expect(M.scoreToCp({ cp: 42 })).toBe(42);
    expect(M.scoreToCp({ cp: 99999 })).toBe(M.MATE_CP);
    expect(M.scoreToCp({ mate: 3 })).toBe(M.MATE_CP);
    expect(M.scoreToCp({ mate: -1 })).toBe(-M.MATE_CP);
    expect(M.scoreToCp(null)).toBe(0);
  });

  test('la probabilité de gain vaut 50 % à égalité et croît avec l\'avantage', () => {
    expect(M.winPct(0)).toBeCloseTo(50, 6);
    expect(M.winPct(300)).toBeGreaterThan(M.winPct(100));
    expect(M.winPct(100)).toBeGreaterThan(M.winPct(-100));
    expect(M.winPct(M.MATE_CP)).toBeGreaterThan(97);
    expect(M.winPct(-M.MATE_CP)).toBeLessThan(3);
  });
});

describe('classification', () => {
  test('le meilleur coup n\'est jamais une faute, même en position perdue', () => {
    expect(M.classify(35, true)).toBe('meilleur');
  });

  test('les seuils sont 5, 10 et 20 points de probabilité de gain', () => {
    expect(M.classify(25, false)).toBe('gaffe');
    expect(M.classify(10, false)).toBe('erreur');
    expect(M.classify(5, false)).toBe('imprecision');
    expect(M.classify(4.9, false)).toBe('bon');
  });

  test('la précision décroît avec la perte moyenne et reste entre 0 et 100', () => {
    expect(M.accuracy(0)).toBeGreaterThan(99.9);
    expect(M.accuracy(0)).toBeLessThanOrEqual(100);
    expect(M.accuracy(5)).toBeGreaterThan(M.accuracy(15));
    expect(M.accuracy(500)).toBeGreaterThanOrEqual(0);
  });
});

describe('lecture d\'une partie', () => {
  const FULL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const ENDG = '8/5k2/8/5p1p/4b3/R7/PP1B1K1P/8 b - - 0 40';

  test('phase selon le numéro de coup et le matériel restant', () => {
    expect(M.phaseOf(FULL, 4)).toBe('ouverture');
    expect(M.phaseOf(FULL, 30)).toBe('milieu');
    expect(M.phaseOf(ENDG, 30)).toBe('finale');
  });

  test('horloges et incréments', () => {
    expect(M.parseClock('0:02:59.9')).toBe(179.9);
    expect(M.parseClock('2:30')).toBe(150);
    expect(M.incrementOf('600+5')).toBe(5);
    expect(M.incrementOf('180')).toBe(0);
  });

  test('nom d\'ouverture tiré de l\'URL chess.com', () => {
    expect(M.openingName('[ECOUrl "https://www.chess.com/openings/Closed-Sicilian-Defense-Grand-Prix-Attack-3...g6-4.Bc4"]'))
      .toBe('Closed Sicilian Defense Grand Prix Attack');
    expect(M.openingName('rien')).toBe('Inconnue');
  });

  test('les coups collés au nom par « ... » sont retirés (défaut relevé dans l\'audit)', () => {
    expect(M.openingName('[ECOUrl "https://www.chess.com/openings/Kings-Indian-Defense-Orthodox-Variation...8.Nxd4-Re8"]'))
      .toBe('Kings Indian Defense Orthodox Variation');
  });

  test('cadence déduite du contrôle de temps', () => {
    expect(M.timeClassOf('60')).toBe('bullet');
    expect(M.timeClassOf('180+2')).toBe('blitz');
    expect(M.timeClassOf('600')).toBe('rapid');
    expect(M.timeClassOf('1/86400')).toBe('daily');
    expect(M.timeClassOf('-')).toBe('inconnue');
    expect(M.timeClassOf(undefined)).toBe('inconnue');
  });
});

describe('synthèse d\'une partie', () => {
  const plies = [
    ply({ tag: 'meilleur' }),
    ply({ tag: 'gaffe', cpLoss: 400, wpLoss: 30, threat: 'prise', secs: 2, cpBefore: 250 }),
    ply({ tag: 'erreur', cpLoss: 200, wpLoss: 12, threat: 'prise', secs: 3, phase: 'finale' }),
    ply({ tag: 'imprecision', cpLoss: 80, wpLoss: 6 }),
    ply({ color: 'b', tag: 'gaffe', cpLoss: 900, wpLoss: 40 }),
  ];
  const s = M.summarize(plies, 'w');

  test('seuls les demi-coups du joueur étudié comptent', () => {
    expect(s.moves).toBe(4);
    expect(s.counts.gaffe).toBe(1);
    expect(s.counts.erreur).toBe(1);
    expect(s.acpl).toBe(Math.round((400 + 200 + 80) / 4));
  });

  test('motifs, fautes rapides, pic d\'avantage et phases', () => {
    expect(s.motifs.prise).toBe(2);
    expect(s.motifs.mat).toBe(0);
    expect(s.fastBad).toBe(2);
    expect(s.peak).toBe(250);
    expect(s.phases.finale.n).toBe(1);
  });

  test('les coups les plus coûteux viennent en premier, les coups corrects sont exclus', () => {
    expect(s.worst[0].tag).toBe('gaffe');
    expect(s.worst).toHaveLength(3);
  });

  test('fusionner des synthèses donne la synthèse de l\'ensemble des coups', () => {
    const a = [ply({ tag: 'gaffe', cpLoss: 400, wpLoss: 30, threat: 'mat', secs: 2 }), ply({ tag: 'meilleur' })];
    const b = [ply({ tag: 'erreur', cpLoss: 150, wpLoss: 11, phase: 'finale', secs: 1 }), ply({ tag: 'bon', cpLoss: 10, wpLoss: 1, phase: 'ouverture' }), ply()];
    const merged = M.mergeSummaries([M.summarize(a, 'w'), M.summarize(b, 'w')]);
    const whole = M.summarize([...a, ...b], 'w');
    expect(merged.moves).toBe(whole.moves);
    expect(merged.counts).toEqual(whole.counts);
    expect(merged.motifs).toEqual(whole.motifs);
    expect(merged.phases).toEqual(whole.phases);
    expect(merged.acpl).toBe(whole.acpl);
    expect(merged.accuracy).toBeCloseTo(whole.accuracy, 9);
    expect(merged.fastBad).toBe(whole.fastBad);
  });
});

describe("validation d'une synthèse venue de l'extérieur", () => {
  test("une synthèse produite par l'application est acceptée", () => {
    expect(M.isSummary(M.summarize([ply({ tag: 'gaffe', wpLoss: 30 })], 'w'))).toBe(true);
    expect(M.isSummary(JSON.parse(JSON.stringify(M.summarize([], 'w'))))).toBe(true);
  });

  test("un objet incomplet ou d'un autre type est refusé", () => {
    expect(M.isSummary(null)).toBe(false);
    expect(M.isSummary({ accuracy: 80 })).toBe(false);
    expect(M.isSummary({ ...M.summarize([], 'w'), counts: { gaffe: 'x' } })).toBe(false);
    expect(M.isSummary({ ...M.summarize([], 'w'), worst: 'non' })).toBe(false);
  });
});

describe('conseils', () => {
  test('matériel en prise, jeu trop rapide et non-conversion sont signalés, chacun avec cause et correction', () => {
    const s = M.summarize([
      ply({ tag: 'gaffe', cpLoss: 400, wpLoss: 30, threat: 'prise', secs: 2, cpBefore: 250 }),
      ply({ tag: 'erreur', cpLoss: 200, wpLoss: 12, threat: 'prise', secs: 3 }),
    ], 'w');
    const a = M.advice(s, { outcome: 'l' });
    expect(a.some(x => /en prise/.test(x.t))).toBe(true);
    expect(a.some(x => /moins de 5 secondes/.test(x.t))).toBe(true);
    expect(a.some(x => /gagnante/.test(x.t))).toBe(true);
    for (const x of a) {
      expect(x.why.length).toBeGreaterThan(40);
      expect(x.how.length).toBeGreaterThan(40);
    }
  });

  test('aucune faute : un seul message neutre', () => {
    const clean = M.summarize([ply({ tag: 'meilleur' }), ply({ tag: 'bon' })], 'w');
    expect(M.advice(clean, { outcome: 'w' })).toHaveLength(1);
    expect(M.advice(clean, {})[0].t).toMatch(/Rien de grave/);
  });

  test('chaque motif détecté remonte en conseil', () => {
    for (const [k, m] of Object.entries(M.MOTIFS)) {
      const s = M.summarize([ply({ tag: 'gaffe', wpLoss: 30, cpLoss: 400, threat: k as keyof typeof M.MOTIFS })], 'w');
      expect(M.advice(s, {}).some(x => x.t.startsWith(m.label))).toBe(true);
    }
  });

  test('conseils globaux : temps, couleur, pire et meilleure ouverture', () => {
    const g = M.globalAdvice({
      n: 40, w: 15, l: 20, d: 5,
      byColor: { w: { n: 20, w: 12, l: 6, d: 2 }, b: { n: 20, w: 3, l: 14, d: 3 } },
      byClass: { blitz: { n: 40, w: 15, l: 20, d: 5 } },
      lossReasons: { timeout: 8, resigned: 12 },
      winReasons: { resigned: 15 },
      openings: new Map([['Scandinavian Defense', { n: 8, w: 1, l: 7, d: 0 }], ['Italian Game', { n: 10, w: 7, l: 2, d: 1 }]]),
      accSum: 0, accN: 0,
    });
    expect(g.some(x => /au temps/.test(x.t))).toBe(true);
    expect(g.some(x => /noirs/.test(x.t))).toBe(true);
    expect(g.some(x => /Scandinavian/.test(x.t))).toBe(true);
    expect(g.some(x => /Italian/.test(x.t))).toBe(true);
    for (const x of g) expect(x.why && x.how).toBeTruthy();
  });
});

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

  test('seuils calibrés, figés : fautes à 5, 10 et 15 points de probabilité de gain (Lichess)', () => {
    expect(M.classify(15, false)).toBe('gaffe');
    expect(M.classify(14.9, false)).toBe('erreur');
    expect(M.classify(10, false)).toBe('erreur');
    expect(M.classify(9.9, false)).toBe('imprecision');
    expect(M.classify(5, false)).toBe('imprecision');
    expect(M.classify(4.9, false)).toBe('bon');
  });

  test('seuils calibrés, figés : zone sans faute subdivisée à 2, 3 et 4 points', () => {
    expect(M.classify(1.9, false)).toBe('meilleur');
    expect(M.classify(2, false)).toBe('excellent');
    expect(M.classify(3, false)).toBe('bien');
    expect(M.classify(4, false)).toBe('bon');
    expect(Object.keys(M.TAGS)).toHaveLength(7);
  });

  test('passage au point de vue des blancs : signe inversé quand les noirs ont le trait, distance du mat conservée', () => {
    expect(M.toWhite({ cp: 30 }, 'w')).toEqual({ cp: 30 });
    expect(M.toWhite({ cp: 30 }, 'b')).toEqual({ cp: -30 });
    expect(M.toWhite({ mate: 3 }, 'b')).toEqual({ mate: -3 });
    expect(M.toWhite(null, 'b')).toBeNull();
  });

  test('mats, règles de Lichess : laisser un mat forcé', () => {
    // MateCreated : gaffe, sauf position déjà très mauvaise (< -7 : erreur ; < -9,99 : imprécision)
    expect(M.mateJudgement({ cp: 50 }, { mate: -1 })).toBe('gaffe');
    expect(M.mateJudgement({ cp: -800 }, { mate: -3 })).toBe('erreur');
    expect(M.mateJudgement({ cp: -1200 }, { mate: -3 })).toBe('imprecision');
  });

  test('mats, règles de Lichess : rater un mat forcé', () => {
    // MateLost : gaffe, sauf si l'on reste très gagnant (> 7 : erreur ; > 9,99 : imprécision)
    expect(M.mateJudgement({ mate: 2 }, { cp: 300 })).toBe('gaffe');
    expect(M.mateJudgement({ mate: 2 }, { cp: 800 })).toBe('erreur');
    expect(M.mateJudgement({ mate: 2 }, { cp: 1500 })).toBe('imprecision');
    expect(M.mateJudgement({ mate: 2 }, { mate: -4 })).toBe('gaffe');
  });

  test('mats : un mat plus lent, ou un écart sans mat, ne relèvent pas de ces règles', () => {
    expect(M.mateJudgement({ mate: 2 }, { mate: 5 })).toBeNull();
    expect(M.mateJudgement({ cp: 40 }, { cp: -300 })).toBeNull();
    expect(M.mateJudgement({ mate: -2 }, { mate: -1 })).toBeNull();
  });

  test('précision d\'un coup : formule de Lichess, 100 sans perte, bornée à [0, 100]', () => {
    expect(M.moveAccuracy(60, 60)).toBe(100);
    expect(M.moveAccuracy(60, 70)).toBe(100);
    expect(M.moveAccuracy(60, 50)).toBeCloseTo(103.1668100711649 * Math.exp(-0.04354415386753951 * 10) - 3.166924740191411 + 1, 10);
    expect(M.moveAccuracy(100, 0)).toBe(0);
  });

  test('précision d\'une partie : moyenne de la moyenne pondérée par la volatilité et de la moyenne harmonique', () => {
    // Trois coups parfaits des blancs, puis une gaffe des noirs : les noirs perdent en précision, pas les blancs.
    const wins = [50, 50, 50, 50, 90];
    const acc = M.gameAccuracy(wins);
    expect(acc.w).toBe(100);
    const a = [100, M.moveAccuracy(50, 10)];           // coups des noirs, de leur point de vue
    const harmonic = 2 / (1 / 100 + 1 / Math.max(1, a[1]));
    // fenêtre de 2 positions : écarts-types 0, 0, 0, 20 bornés à [0,5 ; 12]
    const weighted = (a[0] * 0.5 + a[1] * 12) / (0.5 + 12);
    expect(acc.b).toBeCloseTo((weighted + harmonic) / 2, 10);
  });

  test('précision : une partie sans coup d\'une couleur ne donne rien pour elle', () => {
    expect(M.gameAccuracy([50, 55]).b).toBeNull();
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
    // La précision est calculée par partie : la fusion en fait la moyenne pondérée par les coups.
    const [sa, sb] = [M.summarize(a, 'w'), M.summarize(b, 'w')];
    expect(merged.accuracy).toBeCloseTo((sa.accuracy * sa.moves + sb.accuracy * sb.moves) / (sa.moves + sb.moves), 9);
    expect(merged.fastBad).toBe(whole.fastBad);
  });
});

describe("validation d'une synthèse venue de l'extérieur", () => {
  test("une synthèse produite par l'application est acceptée", () => {
    expect(M.isSummary(M.summarize([ply({ tag: 'gaffe', wpLoss: 30 })], 'w'))).toBe(true);
    expect(M.isSummary(JSON.parse(JSON.stringify(M.summarize([], 'w'))))).toBe(true);
  });

  test('une synthèse antérieure aux sept classes reste acceptée et se fusionne sans valeur manquante', () => {
    const old = M.summarize([ply({ tag: 'gaffe', wpLoss: 30 })], 'w');
    const { excellent: _e, bien: _b, ...counts5 } = old.counts;
    const s5 = { ...old, counts: counts5 };
    expect(M.isSummary(s5)).toBe(true);
    const merged = M.mergeSummaries([s5 as never, old]);
    expect(merged.counts.excellent).toBe(0);
    expect(merged.counts.gaffe).toBe(2);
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

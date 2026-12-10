// Détecteurs de motifs et explications d'un coup, sur des positions dont la réponse est connue.
import { Chess } from 'chess.js';
import { describe, expect, test } from 'vitest';
import * as E from '../../src/domain/analysis/explain';
import type { Ply } from '../../src/domain/types';

/** Les motifs du coup `lan` joué depuis `fen`. */
const kinds = (fen: string, lan: string) => E.patternsOf(fen, lan).map(p => p.kind);

describe('détecteurs de motifs', () => {
  test('fourchette : le cavalier attaque le roi et la tour, sur une case sûre', () => {
    const r = E.patternsOf('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5c7');
    expect(r.map(p => p.kind)).toEqual(['fourchette']);
    expect(r[0].detail).toBe('le cavalier blanc en c7 attaque le roi noir en e8 et la tour noire en a8');
  });

  test('pas de fourchette si le cavalier peut être pris sans contrepartie', () => {
    expect(kinds('r2bk3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5c7')).not.toContain('fourchette');
  });

  test('pas de fourchette sur deux pions défendus', () => {
    expect(kinds('4k3/8/2p1p3/3p4/8/8/8/3NK3 w - - 0 1', 'd1e3')).toEqual([]);
  });

  test('clouage : le fou cloue le cavalier devant le roi', () => {
    const r = E.patternsOf('4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'f1b5');
    expect(r.map(p => p.kind)).toEqual(['clouage']);
    expect(r[0].detail).toBe('le fou blanc en b5 cloue le cavalier noir en c6 devant le roi noir en e8');
  });

  test('pas de clouage si la pièce clouée prend sans contrepartie la pièce qui cloue', () => {
    // la dame noire en c6 prend le fou en b5, qui n'est pas défendu
    expect(kinds('4k3/8/2q5/8/8/8/8/4KB2 w - - 0 1', 'f1b5')).not.toContain('clouage');
  });

  test('clouage de la dame par un fou défendu : la prise du fou coûte la dame', () => {
    expect(kinds('4k3/8/2q5/8/P7/8/8/4KB2 w - - 0 1', 'f1b5')).toEqual(['clouage']);
  });

  test('enfilade : la tour attaque le roi, la dame est derrière', () => {
    const r = E.patternsOf('8/8/8/8/3k3q/8/8/RK6 w - - 0 1', 'a1a4');
    expect(r.map(p => p.kind)).toEqual(['enfilade']);
    expect(r[0].detail).toBe('la tour blanche en a4 attaque le roi noir en d4, et derrière lui la dame noire en h4');
  });

  test('attaque à la découverte : le cavalier libère la colonne de la tour vers la dame', () => {
    const r = E.patternsOf('4k3/4q3/8/8/4N3/8/8/K3R3 w - - 0 1', 'e4g5');
    expect(r.map(p => p.kind)).toContain('decouverte');
    expect(r.find(p => p.kind === 'decouverte')!.detail).toBe('en quittant e4, le cavalier blanc libère la tour blanche en e1, qui attaque la dame noire en e7');
  });

  test('échec à la découverte', () => {
    const r = E.patternsOf('4k3/8/8/8/4N3/8/8/K3R3 w - - 0 1', 'e4c3');
    expect(r.map(p => p.label)).toContain('Échec à la découverte');
  });

  test('prise d\'une pièce sans défense, et rien pour une pièce défendue prise par plus fort', () => {
    const r = E.patternsOf('4k3/8/8/8/2b3R1/8/8/4K3 w - - 0 1', 'g4c4');
    expect(r.map(p => p.kind)).toEqual(['sans_defense']);
    expect(r[0].detail).toBe('le fou noir en c4 n\'est défendu par aucune pièce');
    expect(kinds('4k3/8/8/1p6/2b3R1/8/8/4K3 w - - 0 1', 'g4c4')).toEqual([]);
  });

  test('prise par une pièce de moindre valeur', () => {
    const r = E.patternsOf('4k3/8/4p3/3Q4/8/8/8/4K3 b - - 0 1', 'e6d5');
    expect(r.map(p => p.kind)).toEqual(['sans_defense']);
    expect(r[0].detail).toBe('la dame blanche en d5 est prise par un pion, de moindre valeur');
  });

  test('accord : le cavalier est pris, la dame est prise', () => {
    expect(E.patternsOf('4k3/8/1n6/P7/8/8/8/4K3 w - - 0 1', 'a5b6')[0].detail).toBe('le cavalier noir en b6 est pris par un pion, de moindre valeur');
  });

  test('reprise : « sans défense » écarté, la prise par moins fort gardée, tout écarté sur demande', () => {
    expect(E.patternsOf('4k3/8/8/8/2b3R1/8/8/4K3 w - - 0 1', 'g4c4', { recapture: true })).toEqual([]);
    expect(kinds('4k3/8/4p3/3Q4/8/8/8/4K3 b - - 0 1', 'e6d5')).toEqual(['sans_defense']);
    expect(E.patternsOf('4k3/8/4p3/3Q4/8/8/8/4K3 b - - 0 1', 'e6d5', { recapture: true }).map(p => p.kind)).toEqual(['sans_defense']);
    expect(E.patternsOf('4k3/8/4p3/3Q4/8/8/8/4K3 b - - 0 1', 'e6d5', { recapture: 'ignore' })).toEqual([]);
  });

  test('mat du couloir reconnu, mat du berger non', () => {
    expect(E.isBackRankMate(new Chess('R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1'))).toBe(true);
    expect(E.isBackRankMate(new Chess('r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4'))).toBe(false);
    expect(E.isBackRankMate(new Chess('6k1/5ppp/8/8/8/8/8/R5K1 b - - 0 1'))).toBe(false);   // pas mat
  });
});

describe('matériel au terme d\'une variante', () => {
  test('la dame prise par un pion : -8, une dame contre un pion', () => {
    const m = E.materialLine('4k3/8/4p3/3p4/8/8/8/3QK3 w - - 0 1', ['d1d5', 'e6d5'], 'w')!;
    expect(m.delta).toBe(-8);
    expect(m.lost).toEqual(['q']);
    expect(m.won).toEqual(['p']);
  });

  test('une prise en suspens n\'est pas un point d\'arrêt : on revient à la dernière position calme', () => {
    // la variante s'arrête sur Fxc4 alors que le pion b5 reprend : la position n'est pas réglée
    const m = E.materialLine('4k3/8/8/1p6/2n5/8/8/4KB2 w - - 0 1', ['f1c4'], 'w')!;
    expect(m.settled).toBe(-1);
    expect(m.delta).toBe(0);
  });

  test('une reprise à valeur égale, sur une pièce défendue, est aussi en suspens', () => {
    // Cxd5 : le cavalier f6 reprend ; la pièce reprise est défendue par e4, à valeur égale
    const m = E.materialLine('4k3/8/5n2/3n4/4P3/2N2P2/8/4K3 w - - 0 1', ['c3d5'], 'w')!;
    expect(m.settled).toBe(-1);
  });

  test('le bilan ne lit pas au-delà de l\'horizon', () => {
    const shuffle = ['e1d1', 'e8d8', 'd1e1', 'd8e8', 'e1d1', 'e8d8', 'd1e1', 'd8e8', 'e1d1', 'e8d8', 'd1e1', 'd8e8'];
    expect(E.materialLine('4k3/8/8/8/8/8/8/4K3 w - - 0 1', shuffle, 'w')!.moves).toHaveLength(E.MATERIAL_HORIZON);
  });

  test('bilan net : les pièces échangées s\'annulent', () => {
    expect(E.minus(['b', 'b', 'n', 'p'], ['b', 'n', 'n'])).toEqual(['b', 'p']);
    expect(E.minus(['n', 'n'], ['b', 'n', 'n'])).toEqual([]);
  });

  test('variante illisible : pas de bilan', () => {
    expect(E.materialLine('4k3/8/8/8/8/8/8/4K3 w - - 0 1', ['e1e5'], 'w')).toBeNull();
  });
});

const base = (o: Partial<Ply>): Ply => ({
  n: 0, moveNo: 1, color: 'w', san: '?', lan: '?', from: '', to: '',
  cpBefore: 0, cpAfter: 0, cpLoss: 0, wpLoss: 0, tag: 'meilleur',
  best: null, bestFrom: null, bestTo: null, replySan: null, phase: 'milieu', secs: null, threat: null, ...o,
});
const certainties = (x: E.Explanation) => x.facts.map(f => f.kind + ':' + f.certainty);

describe('explication d\'un coup', () => {
  test('mat du berger : 3...Nf6 permet le mat, certain', () => {
    const x = E.explainPly('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', base({
      color: 'b', san: 'Nf6', lan: 'g8f6', tag: 'gaffe', best: 'g6',
      evBest: { cp: 40 }, evPlayed: { mate: 1 }, pvBest: ['g7g6', 'h5f3'], pvPlayed: ['g8f6', 'h5f7'],
    }))!;
    expect(x.threat).toBe('mat');
    expect(x.facts[0]).toMatchObject({ kind: 'mat', certainty: 'certain' });
    expect(x.facts[0].text).toBe('Après Nf6, les Blancs matent en 1 : 4.Qxf7#.');
  });

  test('le coup qui mate', () => {
    const x = E.explainPly('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', base({
      san: 'Qxf7#', lan: 'h5f7', evBest: { mate: 1 }, evPlayed: { mate: 1 }, pvBest: ['h5f7'], pvPlayed: ['h5f7'],
    }))!;
    expect(x.facts.map(f => f.text)).toEqual(['Qxf7# : échec et mat.']);
    expect(x.threat).toBeNull();
  });

  test('mat manqué, et c\'est un mat du couloir', () => {
    const x = E.explainPly('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', base({
      san: 'Ra2', lan: 'a1a2', tag: 'gaffe', best: 'Ra8#',
      evBest: { mate: 1 }, evPlayed: { cp: 600 }, pvBest: ['a1a8'], pvPlayed: ['a1a2', 'h7h6'],
    }))!;
    expect(x.threat).toBe('mat_manque');
    expect(certainties(x)).toEqual(['mat:certain', 'couloir:probable']);
    expect(x.facts[0].text).toBe('1.Ra8# matait immédiatement.');
  });

  test('perte de matériel démontrée par la variante, et la pièce prise par plus faible', () => {
    const x = E.explainPly('4k3/8/4p3/3p4/8/8/8/3QK3 w - - 0 1', base({
      san: 'Qxd5', lan: 'd1d5', tag: 'gaffe', best: 'Kd2',
      evBest: { cp: 700 }, evPlayed: { cp: -100 }, pvBest: ['e1d2', 'e8d7'], pvPlayed: ['d1d5', 'e6d5'],
    }))!;
    expect(x.threat).toBe('prise');
    expect(certainties(x)).toEqual(['materiel:certain', 'sans_defense:probable']);
    expect(x.facts[0].text).toBe('Dans la variante du moteur, Qxd5 coûte aux Blancs une dame contre un pion (8 points de matériel) : 1.Qxd5 exd5. Avec 1.Kd2, ils ne perdaient rien.');
    expect(x.facts[1].text).toBe('Réfutation — pièce mal défendue (1...exd5) : la dame blanche en d5 est prise par un pion, de moindre valeur.');
  });

  test('gain de matériel manqué : pièce sans défense', () => {
    const x = E.explainPly('4k3/8/8/8/2b3R1/8/8/4K3 w - - 0 1', base({
      san: 'Kd2', lan: 'e1d2', tag: 'gaffe', best: 'Rxc4',
      evBest: { cp: 500 }, evPlayed: { cp: 0 }, pvBest: ['g4c4', 'e8d7'], pvPlayed: ['e1d2', 'c4e6'],
    }))!;
    expect(x.threat).toBe('gain_manque');
    expect(certainties(x)).toEqual(['materiel:certain', 'sans_defense:probable']);
    expect(x.facts[0].text).toBe('1.Rxc4 gagnait un fou (3 points de matériel) : 1.Rxc4 Kd7.');
    expect(x.facts[1].text).toBe('Manqué — pièce sans défense (1.Rxc4) : le fou noir en c4 n\'est défendu par aucune pièce.');
  });

  test('un bon coup tactique est expliqué : fourchette et gain de la tour', () => {
    const x = E.explainPly('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', base({
      san: 'Nc7+', lan: 'b5c7', evBest: { cp: 900 }, evPlayed: { cp: 900 },
      pvBest: ['b5c7', 'e8d7', 'c7a8'], pvPlayed: ['b5c7', 'e8d7', 'c7a8'],
    }))!;
    expect(certainties(x)).toEqual(['materiel:certain', 'fourchette:probable']);
    expect(x.facts[0].text).toBe('Dans la variante du moteur, Nc7+ gagne une tour (5 points de matériel) : 1.Nc7+ Kd7 2.Nxa8.');
    expect(x.threat).toBeNull();
  });

  test('une reprise n\'est pas un gain : le coup précédent de l\'adversaire est compté', () => {
    const fen = '4k3/8/8/8/8/2n5/1P6/4K3 w - - 0 1';
    const p = base({ san: 'bxc3', lan: 'b2c3', evBest: { cp: 100 }, evPlayed: { cp: 100 }, pvBest: ['b2c3', 'e8d7'], pvPlayed: ['b2c3', 'e8d7'] });
    expect(certainties(E.explainPly(fen, p)!)).toContain('materiel:certain');
    expect(E.explainPly(fen, p, { fen: '4k3/8/8/3n4/8/2N5/1P6/4K3 b - - 0 1', lan: 'd5c3' })!.facts).toEqual([]);
  });

  test('ne pas reprendre une pièce coûte du matériel', () => {
    const fen = '4k3/8/8/8/8/2n5/1P6/4K3 w - - 0 1';
    const x = E.explainPly(fen, base({
      san: 'Kf1', lan: 'e1f1', tag: 'gaffe', best: 'bxc3', evBest: { cp: 100 }, evPlayed: { cp: -300 },
      pvBest: ['b2c3', 'e8d7'], pvPlayed: ['e1f1', 'c3e4'],
    }), { fen: '4k3/8/8/3n4/8/2N5/1P6/4K3 b - - 0 1', lan: 'd5c3' })!;
    expect(x.threat).toBe('prise');
    expect(x.facts[0].text).toMatch(/^Dans la variante du moteur, Kf1 coûte aux Blancs un cavalier \(3 points de matériel\)/);
  });

  test('un coup sans faute ne reçoit ni « coûte » ni « gagnait »', () => {
    const x = E.explainPly('4k3/8/4p3/3p4/8/8/8/3QK3 w - - 0 1', base({
      san: 'Qxd5', lan: 'd1d5', tag: 'bon', best: 'Kd2',
      evBest: { cp: 700 }, evPlayed: { cp: 650 }, pvBest: ['e1d2', 'e8d7'], pvPlayed: ['d1d5', 'e6d5'],
    }))!;
    expect(x.facts.filter(f => f.kind === 'materiel')).toEqual([]);
  });

  test('promotion : décrite du bon côté', () => {
    const x = E.explainPly('8/P3k3/8/8/8/8/8/4K3 w - - 0 1', base({
      san: 'a8=Q', lan: 'a7a8q', evBest: { cp: 900 }, evPlayed: { cp: 900 }, pvBest: ['a7a8q', 'e7d6'], pvPlayed: ['a7a8q', 'e7d6'],
    }))!;
    expect(x.facts[0].text).toBe('Dans la variante du moteur, a8=Q gagne une promotion (8 points de matériel) : 1.a8=Q Kd6.');
  });

  test('sans matériel ni motif : explication indicative, sans raison inventée', () => {
    const x = E.explainPly('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', base({
      san: 'Nh3', lan: 'g1h3', tag: 'imprecision', best: 'e4',
      evBest: { cp: 30 }, evPlayed: { cp: -40 }, pvBest: ['e2e4', 'e7e5'], pvPlayed: ['g1h3', 'd7d5'],
    }))!;
    expect(certainties(x)).toEqual(['ecart:indicatif']);
    expect(x.facts[0].text).toMatch(/^Le moteur préfère 1\.e4 \(\+0\.30, contre -0\.40 après Nh3\) : 1\.e4 e5\. /);
    expect(x.facts[0].text).toMatch(/ne sait pas encore nommer/);
    expect(x.threat).toBeNull();
  });

  test('mat inévitable : le constat, pas de motif reproché', () => {
    // Kg1 est le seul coup légal, et Tb1 mate ensuite
    const x = E.explainPly('7k/8/8/8/8/1r6/r7/7K w - - 0 1', base({
      san: 'Kg1', lan: 'h1g1', evBest: { mate: -1 }, evPlayed: { mate: -1 }, pvBest: ['h1g1', 'b3b1'], pvPlayed: ['h1g1', 'b3b1'],
    }))!;
    expect(x.threat).toBeNull();
    expect(x.facts.map(f => f.text)).toEqual(['Le mat était déjà inévitable : 1...Rb1#.']);
  });

  test('analyse de l\'ancien moteur (sans variantes) : pas d\'explication', () => {
    expect(E.explainPly('4k3/8/8/8/8/8/8/4K3 w - - 0 1', base({ lan: 'e1e2' }))).toBeNull();
  });
});

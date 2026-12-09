// Jeu de référence pour le calibrage de la classification (Phase 3, étape 3c).
//
// Trois sortes de parties :
// - des lignes théoriques d'ouverture : aucun coup ne doit y être classé imprécision ou pire ;
// - des miniatures dont certains coups ont une classe certaine par la seule logique des échecs :
//   un coup qui mate, ou qui force le mat, est un meilleur coup ; un coup qui laisse un mat forcé
//   alors que la position n'était pas perdue est une gaffe ;
// - des parties réelles complètes (real-games.pgn, parties publiques chess.com), sans vérité
//   connue, pour mesurer la stabilité entre profils.
import { readFileSync } from 'node:fs';
import type { Tag } from '../../src/domain/types';

export interface Expectation {
  /** Coup en notation « 5...Fxd1 » (SAN anglaise : « 5...Bxd1 »). */
  move: string;
  tag: Tag;
  why: string;
}

export interface RefGame {
  name: string;
  pgn: string;
  /** Ligne théorique : aucun coup ne doit être une faute (imprécision, erreur, gaffe). */
  theory?: true;
  expect?: Expectation[];
}

export const THEORY: RefGame[] = [
  { name: 'Espagnole fermée', theory: true, pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 *' },
  { name: 'Espagnole, défense berlinoise', theory: true, pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. O-O Nxe4 5. d4 Nd6 6. Bxc6 dxc6 7. dxe5 Nf5 8. Qxd8+ Kxd8 *' },
  { name: 'Italienne, Giuoco Pianissimo', theory: true, pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O a6 7. a4 O-O 8. Re1 *' },
  { name: 'Sicilienne Najdorf, 6.Fg5', theory: true, pgn: '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Bg5 e6 7. f4 Be7 8. Qf3 Qc7 9. O-O-O Nbd7 *' },
  { name: 'Caro-Kann classique', theory: true, pgn: '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5 5. Ng3 Bg6 6. h4 h6 7. Nf3 Nd7 8. h5 Bh7 9. Bd3 Bxd3 10. Qxd3 *' },
  { name: 'Française Winawer', theory: true, pgn: '1. e4 e6 2. d4 d5 3. Nc3 Bb4 4. e5 c5 5. a3 Bxc3+ 6. bxc3 Ne7 7. Qg4 *' },
  { name: 'Gambit dame refusé, Tartakover', theory: true, pgn: '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 h6 7. Bh4 b6 8. cxd5 Nxd5 9. Bxe7 Qxe7 10. Nxd5 exd5 11. Rc1 Be6 *' },
  { name: 'Slave, variante principale', theory: true, pgn: '1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3 dxc4 5. a4 Bf5 6. e3 e6 7. Bxc4 Bb4 8. O-O O-O *' },
  { name: 'Est-indienne classique', theory: true, pgn: '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 e5 7. O-O Nc6 8. d5 Ne7 *' },
  { name: 'Grünfeld, variante d\'échange', theory: true, pgn: '1. d4 Nf6 2. c4 g6 3. Nc3 d5 4. cxd5 Nxd5 5. e4 Nxc3 6. bxc3 Bg7 7. Nf3 c5 8. Be3 Qa5 9. Qd2 O-O 10. Rc1 *' },
  { name: 'Anglaise, Sicilienne inversée', theory: true, pgn: '1. c4 e5 2. Nc3 Nf6 3. Nf3 Nc6 4. g3 d5 5. cxd5 Nxd5 6. Bg2 Nb6 7. O-O Be7 8. d3 O-O *' },
];

export const MINIATURES: RefGame[] = [
  {
    name: 'Mat du lettré', pgn: '1. f3 e5 2. g4 Qh4# 0-1', expect: [
      { move: '2.g4', tag: 'gaffe', why: 'permet le mat en un dans une position non perdue' },
      { move: '2...Qh4#', tag: 'meilleur', why: 'mate' },
    ],
  },
  {
    name: 'Mat du berger', pgn: '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0', expect: [
      { move: '3...Nf6', tag: 'gaffe', why: 'permet le mat en un dans une position non perdue' },
      { move: '4.Qxf7#', tag: 'meilleur', why: 'mate' },
    ],
  },
  {
    name: 'Mat de Légal', pgn: '1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5# 1-0', expect: [
      { move: '5...Bxd1', tag: 'gaffe', why: 'permet le mat en deux (6.Fxf7+ Re7 7.Cd5#) alors que 5...dxe5 ne perd qu\'un pion' },
      { move: '6.Bxf7+', tag: 'meilleur', why: 'force le mat' },
      { move: '7.Nd5#', tag: 'meilleur', why: 'mate' },
    ],
  },
  {
    name: 'Partie de l\'Opéra (Morphy, 1858)', pgn: '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0', expect: [
      { move: '16.Qb8+', tag: 'meilleur', why: 'force le mat (16...Cxb8 17.Td8#)' },
      { move: '17.Rd8#', tag: 'meilleur', why: 'mate' },
    ],
  },
  {
    name: 'Piège Blackburne-Shilling', pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# 0-1', expect: [
      { move: '7...Nf3#', tag: 'meilleur', why: 'mate' },
    ],
  },
];

/** Parties réelles complètes (sans vérité connue), une par bloc PGN. */
export const REAL: RefGame[] = readFileSync(new URL('./real-games.pgn', import.meta.url), 'utf8')
  .trim().split(/\n\n(?=\[Event )/)
  .map(pgn => ({ name: /\[White "([^"]+)"\][\s\S]*\[Black "([^"]+)"\]/.exec(pgn)!.slice(1).join(' — ') + ' (' + /\[Date "([^"]+)"\]/.exec(pgn)![1] + ')', pgn }));

/** Repère d'un demi-coup : « 5...Bxd1 » ou « 2.g4 ». */
export const label = (moveNo: number, color: 'w' | 'b', san: string) => moveNo + (color === 'w' ? '.' : '...') + san;

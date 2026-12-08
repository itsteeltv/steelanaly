import { expect, test } from 'vitest';
import { importPgn, splitPgn } from '../../src/services/pgn';

const head = (h: Record<string, string>) => Object.entries(h).map(([k, v]) => `[${k} "${v}"]`).join('\n');

const WIN = head({ Event: 'Club', Date: '2026.11.02', White: 'Alice', Black: 'Bob', Result: '1-0', WhiteElo: '1500', BlackElo: '1480', TimeControl: '600' }) +
  '\n\n1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0\n';
const LOSS = head({ Date: '2026.11.03', UTCTime: '18:30:00', White: 'Bob', Black: 'Carol', Result: '0-1', TimeControl: '180+2' }) +
  '\n\n1. f3 e5 2. g4 Qh4# 0-1\n';
const ILLEGAL = head({ White: 'Alice', Black: 'Bob', Result: '1-0' }) + '\n\n1. e4 e5 2. Ke3 1-0\n';
const UNFINISHED = head({ White: 'Alice', Black: 'Bob', Result: '*' }) + '\n\n1. e4 e5 *\n';

test('un fichier de plusieurs parties est découpé partie par partie', () => {
  expect(splitPgn(WIN + '\n' + LOSS)).toHaveLength(2);
  expect(splitPgn('')).toHaveLength(0);
});

test('la partie est lue du point de vue du nom indiqué', () => {
  const { games, errors } = importPgn(WIN, { names: ['alice'] }, 'moi');
  expect(errors).toEqual([]);
  const g = games[0];
  expect(g.source).toBe('pgn');
  expect(g.player).toBe('moi');
  expect([g.color, g.outcome, g.reason]).toEqual(['w', 'w', 'checkmated']);
  expect(g.white).toEqual({ name: 'Alice', rating: 1500 });
  expect(g.timeClass).toBe('rapid');
  expect(g.endTime).toBe(Date.UTC(2026, 10, 2));
  expect(g.id).toMatch(/^pgn:/);
});

test('une défaite avec les blancs est reconnue, avec la date et l\'heure UTC', () => {
  const g = importPgn(LOSS, { names: ['Bob'] }, 'moi').games[0];
  expect([g.color, g.outcome, g.reason, g.timeClass]).toEqual(['w', 'l', 'checkmated', 'blitz']);
  expect(g.endTime).toBe(Date.UTC(2026, 10, 3, 18, 30, 0));
});

test('une partie où le nom n\'apparaît pas est écartée et signalée', () => {
  const { games, errors } = importPgn(WIN + '\n' + LOSS, { names: ['alice'] }, 'moi');
  expect(games).toHaveLength(1);
  expect(errors).toHaveLength(1);
  expect(errors[0].index).toBe(2);
  expect(errors[0].reason).toMatch(/nom/);
});

test('un point de vue fixe (blancs ou noirs) importe toutes les parties', () => {
  const { games } = importPgn(WIN + '\n' + LOSS, { color: 'b' }, 'moi');
  expect(games.map(g => [g.color, g.outcome])).toEqual([['b', 'l'], ['b', 'w']]);
});

test('un coup illégal ou une partie sans résultat sont signalés sans interrompre l\'import', () => {
  const { games, errors } = importPgn(ILLEGAL + '\n' + WIN + '\n' + UNFINISHED, { names: ['alice'] }, 'moi');
  expect(games).toHaveLength(1);
  expect(errors.map(e => e.index)).toEqual([1, 3]);
  expect(errors[0].label).toBe('Alice — Bob');
  expect(errors[1].reason).toMatch(/résultat/);
});

test('la même partie importée deux fois reçoit le même identifiant, et n\'est gardée qu\'une fois par fichier', () => {
  const a = importPgn(WIN, { names: ['alice'] }, 'moi').games[0];
  const twice = importPgn(WIN + '\n' + WIN.replace('Event "Club"', 'Event "Autre"'), { names: ['alice'] }, 'moi');
  expect(twice.games).toHaveLength(1);
  expect(twice.duplicates).toBe(1);
  expect(twice.games[0].id).toBe(a.id);
});

test('un PGN téléchargé depuis chess.com reprend l\'identifiant chess.com de la partie', () => {
  const cc = WIN.replace('[Event "Club"]', '[Event "Live Chess"]\n[Link "https://www.chess.com/game/live/123456"]');
  expect(importPgn(cc, { names: ['alice'] }, 'moi').games[0].id).toBe('cc:live/123456');
});

test('la cause de fin est lue dans l\'en-tête Termination quand il n\'y a pas mat', () => {
  const timeout = head({ White: 'Alice', Black: 'Bob', Result: '1-0', Termination: 'Alice won on time' }) + '\n\n1. e4 e5 1-0\n';
  const none = head({ White: 'Alice', Black: 'Bob', Result: '1/2-1/2' }) + '\n\n1. e4 e5 1/2-1/2\n';
  expect(importPgn(timeout, { names: ['bob'] }, 'moi').games[0]).toMatchObject({ outcome: 'l', reason: 'timeout' });
  expect(importPgn(none, { names: ['bob'] }, 'moi').games[0]).toMatchObject({ outcome: 'd', reason: 'inconnue' });
});

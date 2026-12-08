import { expect, test } from 'vitest';
import { gameId, monthsToFetch, toGame } from '../../src/services/chesscom';

const api = {
  url: 'https://www.chess.com/game/live/123',
  pgn: '[ECOUrl "https://www.chess.com/openings/Italian-Game"]\n\n1. e4 e5 1-0',
  end_time: 1765000000,
  time_class: 'blitz',
  rules: 'chess',
  white: { username: 'Alice', rating: 1500, result: 'win' },
  black: { username: 'bob', rating: 1480, result: 'checkmated' },
  accuracies: { white: 91.2, black: 70.1 },
};

test('l\'identifiant vient de l\'URL de la partie', () => {
  expect(gameId('https://www.chess.com/game/live/123')).toBe('cc:live/123');
  expect(gameId('https://www.chess.com/game/daily/9')).toBe('cc:daily/9');
});

test('une partie de l\'API est convertie du point de vue du joueur, quelle que soit la casse du pseudo', () => {
  const g = toGame(api, 'alice');
  expect(g).toMatchObject({
    id: 'cc:live/123', source: 'chesscom', player: 'alice', color: 'w', outcome: 'w', reason: 'checkmated',
    white: { name: 'Alice', rating: 1500 }, endTime: 1765000000000, timeClass: 'blitz',
    opening: 'Italian Game', ccAccuracy: 91.2, url: api.url,
  });
});

test('défaite avec les noirs, sans précision chess.com', () => {
  const g = toGame({ ...api, accuracies: undefined }, 'bob');
  expect([g.color, g.outcome, g.reason, g.ccAccuracy]).toEqual(['b', 'l', 'checkmated', null]);
});

test('une nulle est reconnue par son code de résultat', () => {
  const draw = { ...api, white: { ...api.white, result: 'repetition' }, black: { ...api.black, result: 'repetition' } };
  expect(toGame(draw, 'alice')).toMatchObject({ outcome: 'd', reason: 'repetition' });
});

const A = (ym: string) => 'https://api.chess.com/pub/player/alice/games/' + ym;
const now = new Date(Date.UTC(2026, 11, 8));

test('la période est comptée en mois calendaires, pas en mois d\'activité (défaut relevé dans l\'audit)', () => {
  const archives = [A('2025/01'), A('2026/12')];
  expect(monthsToFetch(archives, 3, now, [])).toEqual([A('2026/12')]);
});

test('N mois couvrent le mois courant et les N précédents', () => {
  const archives = [A('2026/08'), A('2026/09'), A('2026/10'), A('2026/12')];
  expect(monthsToFetch(archives, 3, now, [])).toEqual([A('2026/09'), A('2026/10'), A('2026/12')]);
});

test('les mois terminés déjà téléchargés ne sont pas redemandés', () => {
  const archives = [A('2026/09'), A('2026/10'), A('2026/12')];
  expect(monthsToFetch(archives, 999, now, ['2026/09', '2026/10'])).toEqual([A('2026/12')]);
});

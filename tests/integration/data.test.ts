import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { expect, test } from 'vitest';
import {
  getPosition, putPosition, type CachedPly,
  countAll, getAnalyses, getGame, getGames, getPlies, getSetting, openAppDb, putAnalysis, putGames, setSetting,
} from '../../src/data/db';
import { exportBackup, importBackup } from '../../src/data/backup';
import { convertLegacy, migrateLegacy, readLegacy } from '../../src/data/legacy';
import { summarize } from '../../src/domain/analysis/metrics';
import { syncPlayer } from '../../src/services/chesscom';
import type { Analysis, Game, Ply, Summary } from '../../src/domain/types';

let seq = 0;
const freshDb = () => openAppDb('test-' + ++seq);

const game = (id: string, o: Partial<Game> = {}): Game => ({
  id, source: 'chesscom', player: 'moi', color: 'w', outcome: 'w', reason: 'resigned',
  white: { name: 'moi', rating: 1500 }, black: { name: 'lui', rating: 1500 },
  endTime: 1000, timeClass: 'blitz', opening: 'Italian Game', ccAccuracy: null, url: null, pgn: '1. e4 e5 1-0', ...o,
});
const summary: Summary = { ...summarize([], 'w'), accuracy: 88.5, moves: 2 };
const fullPly = (n: number, color: 'w' | 'b', san: string): Ply => ({
  n, moveNo: 1, color, san, lan: '', from: '', to: '', cpBefore: 20, cpAfter: 15, cpLoss: 5, wpLoss: 0.5, tag: 'bon',
  best: null, bestFrom: null, bestTo: null, replySan: null, phase: 'ouverture', secs: null, threat: null,
});
const plies = [fullPly(0, 'w', 'e4'), fullPly(1, 'b', 'e5')];
const ana = (gameId: string, o: Partial<Analysis> = {}): Analysis =>
  ({ gameId, engine: 'sf', depth: 11, color: 'w', summary, createdAt: 1, ...o });

/* ---------------------------------------------------------------- parties ---- */

test('les parties enregistrées sont relues, les plus récentes d\'abord, pour le bon joueur', async () => {
  const db = await freshDb();
  await putGames(db, [game('a', { endTime: 1 }), game('b', { endTime: 3 }), game('c', { endTime: 2, player: 'autre' })], true);
  expect((await getGames(db, 'moi')).map(g => g.id)).toEqual(['b', 'a']);
  expect((await getGame(db, 'c'))?.player).toBe('autre');
});

test('un doublon est compté et, sans écrasement, la partie déjà stockée est conservée', async () => {
  const db = await freshDb();
  await putGames(db, [game('a', { opening: 'Italian Game' })], true);
  const r = await putGames(db, [game('a', { opening: 'Autre' }), game('b')], false);
  expect(r).toEqual({ added: 1, duplicates: 1 });
  expect((await getGame(db, 'a'))?.opening).toBe('Italian Game');
});

test('avec écrasement, la partie est mise à jour sans être comptée comme nouvelle', async () => {
  const db = await freshDb();
  await putGames(db, [game('a')], true);
  const r = await putGames(db, [game('a', { ccAccuracy: 91 })], true);
  expect(r).toEqual({ added: 0, duplicates: 1 });
  expect((await getGame(db, 'a'))?.ccAccuracy).toBe(91);
});

/* ---------------------------------------------------------------- analyses ---- */

test('une analyse est stockée en deux parties : la fiche pour les listes, les coups pour la vue détaillée', async () => {
  const db = await freshDb();
  await putAnalysis(db, ana('a'), plies);
  await putAnalysis(db, ana('a', { depth: 14 }), plies);
  await putAnalysis(db, ana('b'), plies);
  const all = await getAnalyses(db);
  expect(all).toHaveLength(3);
  expect(all[0]).not.toHaveProperty('plies');
  expect(await getPlies(db, ana('a', { depth: 14 }))).toEqual(plies);
  expect(await getPlies(db, ana('zzz'))).toBeNull();
});

test('les réglages survivent à la réouverture de la base', async () => {
  const db = await freshDb();
  await setSetting(db, 'player', 'moi');
  db.close();
  const again = await openAppDb(db.name);
  expect(await getSetting(again, 'player')).toBe('moi');
  expect(await getSetting(again, 'absent')).toBeUndefined();
});

/* ------------------------------------------------- anciennes analyses (localStorage) ---- */

const legacyPly = { n: 0, moveNo: 1, color: 'w', san: 'e4', lan: 'e2e4', from: 'e2', to: 'e4', fenBefore: 'F1', fenAfter: 'F2', cpBefore: 20, cpAfter: 15, cpLoss: 5, wpLoss: 0.5, tag: 'bon', best: 'd4', bestFrom: 'd2', bestTo: 'd4', replySan: 'e5', phase: 'ouverture', secs: 3, threat: null };
const legacySummary = { ...summarize([], 'w'), accuracy: 77.7, moves: 1 };
const legacyValue = JSON.stringify({ color: 'w', plies: [legacyPly, { ...legacyPly, n: 1, color: 'b', san: 'e5' }], summary: legacySummary });
const legacyEntries = {
  'sfa:user': 'moi',
  'sfa:https://www.chess.com/game/live/123:11': legacyValue,
  'sfa:https://www.chess.com/game/live/123:14': legacyValue,
  'sfa:https://www.chess.com/game/daily/9:8': legacyValue,
};

test('seules les clés de l\'ancienne application sont lues, sans rien modifier', () => {
  const store: Record<string, string> = { ...legacyEntries, autre: 'x' };
  const storage = { get length() { return Object.keys(store).length; }, key: (i: number) => Object.keys(store)[i], getItem: (k: string) => store[k] } as Storage;
  expect(readLegacy(storage)).toEqual(legacyEntries);
  expect(Object.keys(store)).toHaveLength(5);
});

test('chaque ancienne clé devient une analyse rattachée à sa partie, marquée comme ancienne et sans les FEN', () => {
  const { items, user, errors } = convertLegacy(legacyEntries);
  expect(errors).toEqual([]);
  expect(user).toBe('moi');
  expect(items.map(i => [i.analysis.gameId, i.analysis.depth])).toEqual([['cc:live/123', 11], ['cc:live/123', 14], ['cc:daily/9', 8]]);
  expect(items[0].analysis).toMatchObject({ engine: 'sf10-mv-asm', legacy: true, color: 'w' });
  expect(items[0].analysis.summary.accuracy).toBe(77.7);
  expect(items[0].plies).toHaveLength(2);
  expect(items[0].plies[0]).not.toHaveProperty('fenBefore');
  expect(items[0].plies[0]).toMatchObject({ san: 'e4', cpLoss: 5, tag: 'bon', best: 'd4' });
});

test('une entrée illisible ou incomplète est signalée et n\'empêche pas les autres', () => {
  const { items, errors } = convertLegacy({
    ...legacyEntries,
    'sfa:https://www.chess.com/game/live/5:11': '{pas du json',
    'sfa:https://www.chess.com/game/live/6:11': JSON.stringify({ color: 'w', plies: 'oops', summary: {} }),
  });
  expect(items).toHaveLength(3);
  expect(errors.map(e => e.key).sort()).toEqual(['sfa:https://www.chess.com/game/live/5:11', 'sfa:https://www.chess.com/game/live/6:11']);
});

test("une ancienne analyse dont un coup est inexploitable est refusée plutôt que de faire planter l'affichage", () => {
  const { items, errors } = convertLegacy({
    'sfa:https://www.chess.com/game/live/8:11': JSON.stringify({ color: 'w', plies: [{ ...legacyPly, tag: 'inconnu' }], summary: legacySummary }),
    'sfa:https://www.chess.com/game/live/9:11': JSON.stringify({ color: 'w', plies: [legacyPly], summary: legacySummary }),
  });
  expect(items.map(i => i.analysis.gameId)).toEqual(['cc:live/9']);
  expect(errors.map(e => e.key)).toEqual(['sfa:https://www.chess.com/game/live/8:11']);
});

test('une ancienne analyse au résumé incomplet est conservée : le résumé est recalculé à partir de ses coups', () => {
  const { items, errors } = convertLegacy({
    'sfa:https://www.chess.com/game/live/7:11': JSON.stringify({ color: 'w', plies: [{ ...legacyPly, tag: 'gaffe', wpLoss: 30 }], summary: { accuracy: 80 } }),
  });
  expect(errors).toEqual([]);
  expect(items[0].analysis.summary).toMatchObject({ moves: 1, counts: { gaffe: 1 } });
});

test('la migration écrit tout, se vérifie par relecture, et peut être relancée sans doublon', async () => {
  const db = await freshDb();
  const r1 = await migrateLegacy(db, legacyEntries);
  expect(r1).toMatchObject({ found: 3, migrated: 3, verified: true, user: 'moi' });
  expect(r1.errors).toEqual([]);
  const r2 = await migrateLegacy(db, legacyEntries);
  expect(r2.verified).toBe(true);
  expect((await countAll(db)).analyses).toBe(3);
  const stored = (await getAnalyses(db)).find(a => a.depth === 14)!;
  expect((await getPlies(db, stored))!.map(p => p.san)).toEqual(['e4', 'e5']);
});

/* --------------------------------------------------------------- sauvegarde ---- */

test('une sauvegarde restaurée dans une base vide redonne les mêmes données', async () => {
  const db = await freshDb();
  await putGames(db, [game('a'), game('b')], true);
  await putAnalysis(db, ana('a'), plies);
  await setSetting(db, 'player', 'moi');
  const backup = JSON.parse(JSON.stringify(await exportBackup(db)));

  const other = await freshDb();
  const report = await importBackup(other, backup);
  expect(report).toEqual({ games: { added: 2, existing: 0 }, analyses: { added: 1, existing: 0 } });
  expect(await getGames(other, 'moi')).toEqual(await getGames(db, 'moi'));
  expect(await getPlies(other, ana('a'))).toEqual(plies);
  expect(await getSetting(other, 'player')).toBe('moi');
});

test('restaurer une sauvegarde n\'écrase rien de ce qui existe déjà', async () => {
  const db = await freshDb();
  await putGames(db, [game('a', { opening: 'Ancienne' })], true);
  const backup = await exportBackup(db);
  await putGames(db, [game('a', { opening: 'Actuelle' })], true);
  await setSetting(db, 'player', 'actuel');
  const report = await importBackup(db, { ...backup, settings: { player: 'ancien' } });
  expect(report.games).toEqual({ added: 0, existing: 1 });
  expect((await getGame(db, 'a'))?.opening).toBe('Actuelle');
  expect(await getSetting(db, 'player')).toBe('actuel');
});

test('un fichier qui n\'est pas une sauvegarde de l\'application est refusé', async () => {
  const db = await freshDb();
  await expect(importBackup(db, { foo: 1 })).rejects.toThrow(/sauvegarde/);
  await expect(importBackup(db, { format: 'coach-echecs', schema: 99, games: [], analyses: [], plies: [], settings: {} })).rejects.toThrow(/version/);
});

test("une sauvegarde dont une analyse n'a pas de résumé exploitable est refusée en entier, sans écriture partielle", async () => {
  const db = await freshDb();
  const broken = { format: 'coach-echecs', schema: 1, games: [game('a')], analyses: [{ ...ana('a'), summary: { accuracy: 80 } }], plies: [], settings: {} };
  await expect(importBackup(db, broken)).rejects.toThrow(/endommagée/);
  expect(await countAll(db)).toEqual({ games: 0, analyses: 0 });
});

test("une sauvegarde dont une partie n'a pas ses joueurs est refusée en entier", async () => {
  const db = await freshDb();
  const broken = { format: 'coach-echecs', schema: 1, games: [game('a'), { ...game('b'), white: undefined }], analyses: [], plies: [], settings: {} };
  await expect(importBackup(db, broken)).rejects.toThrow(/endommagée/);
  expect(await countAll(db)).toEqual({ games: 0, analyses: 0 });
});

/* ------------------------------------------------------- synchronisation chess.com ---- */

test('synchroniser enregistre les parties, puis ne retélécharge que le mois en cours', async () => {
  const db = await freshDb();
  const P = 'https://api.chess.com/pub/player/alice';
  const apiGame = (id: number, end: number) => ({
    url: 'https://www.chess.com/game/live/' + id, pgn: '1. e4 e5 1-0', end_time: end, time_class: 'blitz', rules: 'chess',
    white: { username: 'Alice', rating: 1500, result: 'win' }, black: { username: 'bob', rating: 1400, result: 'resigned' },
  });
  const pages: Record<string, unknown> = {
    [P]: { username: 'alice', name: 'Alice A.' },
    [P + '/stats']: { chess_blitz: { last: { rating: 1500 } } },
    [P + '/games/archives']: { archives: [P + '/games/2026/11', P + '/games/2026/12'] },
    [P + '/games/2026/11']: { games: [apiGame(1, 100), { ...apiGame(2, 200), rules: 'chess960' }] },
    [P + '/games/2026/12']: { games: [apiGame(3, 300)] },
  };
  const calls: string[] = [];
  const fetchJson = async (url: string) => { calls.push(url); if (!(url in pages)) throw new Error('404 ' + url); return pages[url]; };
  const now = new Date(Date.UTC(2026, 11, 8));

  const r1 = await syncPlayer(db, 'Alice', 3, { fetchJson, now });
  expect(r1).toMatchObject({ added: 2, total: 2 });
  expect(r1.profile.name).toBe('Alice A.');
  expect((await getGames(db, 'alice')).map(g => g.id)).toEqual(['cc:live/3', 'cc:live/1']);
  expect(await getSetting(db, 'player')).toBe('alice');

  calls.length = 0;
  (pages[P + '/games/2026/12'] as { games: unknown[] }).games.push(apiGame(4, 400));
  const r2 = await syncPlayer(db, 'alice', 3, { fetchJson, now });
  expect(r2).toMatchObject({ added: 1, total: 3 });
  expect(calls).not.toContain(P + '/games/2026/11');
  expect(calls).toContain(P + '/games/2026/12');
});

/* ------------------------------------------------------ cache de positions ---- */

const res = (move: string) => ({ move, score: { cp: 20 }, depth: 12, pv: [move] });
const entry = (o: Partial<CachedPly> = {}): CachedPly =>
  ({ fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -', move: 'e2e4', depth: 12, movetime: 100, best: res('d2d4'), played: res('e2e4'), ...o });

test('une base de la version 1 passe en version 2 sans perdre ses données, avec le cache de positions', async () => {
  const name = 'test-v1-' + ++seq;
  const v1 = await openDB(name, 1, { upgrade(d) {
    d.createObjectStore('games', { keyPath: 'id' }).createIndex('player', 'player');
    d.createObjectStore('analyses', { keyPath: ['gameId', 'engine', 'depth'] }).createIndex('gameId', 'gameId');
    d.createObjectStore('plies', { keyPath: ['gameId', 'engine', 'depth'] });
    d.createObjectStore('settings');
  } });
  await v1.put('games', game('ancienne'));
  v1.close();
  const db = await openAppDb(name);
  expect(db.version).toBe(2);
  expect(await getGame(db, 'ancienne')).toEqual(game('ancienne'));
  await putPosition(db, 'moteur', entry());
  expect(await getPosition(db, 'moteur', entry().fen, 'e2e4')).toEqual(entry());
});

test('le cache est propre à chaque moteur et à chaque coup joué', async () => {
  const db = await freshDb();
  await putPosition(db, 'moteur-a', entry());
  expect(await getPosition(db, 'moteur-b', entry().fen, 'e2e4')).toBeUndefined();
  expect(await getPosition(db, 'moteur-a', entry().fen, 'd2d4')).toBeUndefined();
});

test('le cache n\'entre pas dans la sauvegarde : il se recalcule', async () => {
  const db = await freshDb();
  await putPosition(db, 'moteur', entry());
  expect(Object.keys(await exportBackup(db))).not.toContain('positions');
});

// Service moteur et analyse d'une partie, avec le vrai Stockfish 19 lite (hors ligne).
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { afterAll, describe, expect, test } from 'vitest';
import { explainPly } from '../../src/domain/analysis/explain';
import * as M from '../../src/domain/analysis/metrics';
import { analyzeGame, engineOf, PROFILES, type PlyCache } from '../../src/engine/analyze';
import type { CachedPly } from '../../src/domain/types';
import { AbortError, EnginePool, UciEngine, type Transport } from '../../src/engine/uci';
import { nodeTransport } from './node-engine';

const pool = new EnginePool(nodeTransport, 4);
afterAll(() => pool.terminate());

describe('protocole UCI', () => {
  test('le moteur s\'identifie : nom et réseau', async () => {
    const e = new UciEngine(nodeTransport());
    await e.init();
    expect(e.name).toBe('Stockfish 19 Lite WASM');
    expect(e.network).toMatch(/^nn-\w+\.nnue$/);
    e.terminate();
  });

  test('mat en un : coup, score avec distance, profondeur atteinte', async () => {
    const e = new UciEngine(nodeTransport());
    await e.init();
    const r = await e.search('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', { depth: 10, movetime: 1000 });
    expect(r.move).toBe('a1a8');
    expect(r.score).toEqual({ mate: 1 });
    expect(r.depth).toBeGreaterThan(0);
    e.terminate();
  });

  test('recherche restreinte : le coup imposé est évalué, depuis la même position', async () => {
    const e = new UciEngine(nodeTransport());
    await e.init();
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
    const r = await e.search(fen, { depth: 10, movetime: 500, searchmoves: ['f3g1'] });
    expect(r.move).toBe('f3g1');
    expect(r.pv[0]).toBe('f3g1');
    e.terminate();
  });

  test('interruption : la recherche s\'arrête vite et le moteur reste utilisable', async () => {
    const e = new UciEngine(nodeTransport());
    await e.init();
    const ac = new AbortController();
    const t0 = Date.now();
    const p = e.search('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', { depth: 99, movetime: 20_000 }, ac.signal);
    setTimeout(() => ac.abort(), 100);
    await expect(p).rejects.toBeInstanceOf(AbortError);
    expect(Date.now() - t0).toBeLessThan(2000);
    const r = await e.search('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', { depth: 5, movetime: 500 });
    expect(r.move).toBe('a1a8');
    e.terminate();
  });
});

/** Faux moteur : répond au protocole, mais ne rend jamais la main sur les `go` tant que `hang` est vrai. */
function stuckTransport(state: { hang: boolean; spawned: number }): Transport {
  state.spawned++;
  let cb: (l: string) => void = () => {};
  return {
    post(cmd) {
      queueMicrotask(() => {
        if (cmd === 'uci') cb('uciok');
        else if (cmd === 'isready') cb('readyok');
        else if (cmd.startsWith('go') && !state.hang) { cb('info depth 1 score cp 0 pv e2e4'); cb('bestmove e2e4'); }
      });
    },
    onLine: f => { cb = f; },
    onError: () => {},
    terminate: () => {},
  };
}

describe('groupe de moteurs', () => {
  test('file à priorités : le plus urgent passe d\'abord, à priorité égale dans l\'ordre d\'arrivée', async () => {
    const p1 = new EnginePool(nodeTransport, 1);
    const order: string[] = [];
    const job = (name: string) => async (e: UciEngine) => {
      order.push(name);
      await e.search('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', { depth: 3, movetime: 100 });
    };
    await p1.ready();
    await Promise.all([
      p1.run(job('lot-1'), { priority: 2, timeoutMs: 5000 }),
      p1.run(job('lot-2'), { priority: 2, timeoutMs: 5000 }),
      p1.run(job('affichée'), { priority: 0, timeoutMs: 5000 }),
      p1.run(job('partie'), { priority: 1, timeoutMs: 5000 }),
    ]);
    // Les quatre tâches sont en file avant que le moteur ne se libère : tri complet.
    expect(order).toEqual(['affichée', 'partie', 'lot-1', 'lot-2']);
    p1.terminate();
  });

  test('délai dépassé : le moteur bloqué est remplacé et la tâche relancée une fois', async () => {
    const state = { hang: true, spawned: 0 };
    const p = new EnginePool(() => stuckTransport(state), 1);
    let calls = 0;
    const r = p.run(async e => {
      if (++calls === 2) state.hang = false;
      return (await e.search('8/8/8/8/8/8/8/K6k w - - 0 1', { depth: 1, movetime: 10 })).move;
    }, { timeoutMs: 100 });
    // Premier essai bloqué ; le deuxième, sur un moteur neuf, aboutit.
    await expect(r).resolves.toBe('e2e4');
    expect(calls).toBe(2);
    expect(state.spawned).toBe(2);
  });

  test('deux délais dépassés : la tâche échoue au lieu de bloquer la file', async () => {
    const state = { hang: true, spawned: 0 };
    const p = new EnginePool(() => stuckTransport(state), 1);
    await expect(p.run(e => e.search('8/8/8/8/8/8/8/K6k w - - 0 1', { depth: 1, movetime: 10 }), { timeoutMs: 50 }))
      .rejects.toThrow('délai dépassé');
  });

  test('une tâche annulée avant de démarrer est retirée de la file', async () => {
    const p1 = new EnginePool(nodeTransport, 1);
    const ac = new AbortController();
    const long = p1.run(e => e.search('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', { depth: 8, movetime: 300 }), { timeoutMs: 5000 });
    const queued = p1.run(() => Promise.resolve('jamais'), { signal: ac.signal, timeoutMs: 5000 });
    ac.abort();
    await expect(queued).rejects.toBeInstanceOf(AbortError);
    await long;
    p1.terminate();
  });
});

describe('analyse d\'une partie', () => {
  // Mat du berger : 3...Cf6?? permet 4.Dxf7#.
  const SCHOLAR = '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0';

  test('la gaffe qui permet le mat est trouvée, le coup qui mate est le meilleur', async () => {
    const r = await analyzeGame(pool, SCHOLAR, 'b', PROFILES.rapide);
    const nf6 = r.plies[5], qxf7 = r.plies[6];
    expect(nf6.tag).toBe('gaffe');
    expect(nf6.threat).toBe('mat');
    expect(nf6.evPlayed).toEqual({ mate: 1 });       // point de vue des blancs : les blancs matent en 1
    expect(qxf7.tag).toBe('meilleur');
    expect(qxf7.evPlayed).toEqual({ mate: 1 });
    expect(r.depthMin).toBeGreaterThan(0);
    // L'explication, tirée des variantes réelles du moteur : le mat est démontré.
    const c = new Chess();
    c.loadPgn(SCHOLAR);
    const h = c.history({ verbose: true });
    const x = explainPly(h[5].before, nf6, { fen: h[4].before, lan: h[4].lan })!;
    expect(x.facts[0]).toEqual({ kind: 'mat', certainty: 'certain', text: 'Après Nf6, les Blancs matent en 1 : 4.Qxf7#.' });
  }, 30_000);

  test('aucun « meilleur coup » ne porte de perte, aucun coup ne dépasse le meilleur', async () => {
    const pgn = '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Bg5 e6 7. f4 Qb6 8. Qd2 Qxb2 9. Rb1 Qa3 *';
    const r = await analyzeGame(pool, pgn, 'w', PROFILES.rapide);
    for (const p of r.plies) {
      expect(p.wpLoss).toBeGreaterThanOrEqual(0);
      if (p.tag === 'meilleur') expect(p.wpLoss).toBeLessThan(M.THRESHOLDS.excellent);
      expect(p.pvPlayed![0]).toBe(p.lan);
      expect(p.depth).toBeGreaterThan(0);
    }
  }, 30_000);

  test('ligne théorique (Espagnole fermée) : aucun coup classé comme faute au profil standard', async () => {
    const pgn = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 *';
    const r = await analyzeGame(pool, pgn, 'w', PROFILES.standard);
    const faults = r.plies.filter(p => p.tag === 'imprecision' || p.tag === 'erreur' || p.tag === 'gaffe');
    expect(faults.map(p => p.moveNo + (p.color === 'w' ? '.' : '...') + p.san)).toEqual([]);
  }, 60_000);

  test('interruption : l\'analyse lève AbortError', async () => {
    const ac = new AbortController();
    const p = analyzeGame(pool, SCHOLAR, 'w', PROFILES.approfondi, { signal: ac.signal });
    setTimeout(() => ac.abort(), 50);
    await expect(p).rejects.toBeInstanceOf(AbortError);
  }, 30_000);
});

describe('cache de positions et reprise', () => {
  const memCache = () => {
    const m = new Map<string, CachedPly>();
    const cache: PlyCache = { get: async (fen, move) => m.get(fen + '|' + move), put: async e => { m.set(e.fen + '|' + e.move, e); } };
    return { m, cache };
  };
  /** Compte les tâches confiées aux moteurs. */
  const counting = () => {
    const c = { calls: 0, pool: undefined as unknown as EnginePool };
    c.pool = { run: (fn: never, o: never) => { c.calls++; return pool.run(fn, o); } } as unknown as EnginePool;
    return c;
  };
  const PGN = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 *';

  test('une deuxième analyse relit tout le cache, sans solliciter le moteur, et donne le même résultat', async () => {
    const { m, cache } = memCache();
    const first = await analyzeGame(pool, PGN, 'w', PROFILES.rapide, { cache });
    expect(m.size).toBe(10);
    expect(first.fromCache).toBe(0);
    const c = counting();
    const again = await analyzeGame(c.pool, PGN, 'w', PROFILES.rapide, { cache });
    expect(c.calls).toBe(0);
    expect(again.fromCache).toBe(10);
    expect(again.plies).toEqual(first.plies);
  }, 30_000);

  test('la clé ignore les compteurs de coups : même position, autre numéro de coup, même entrée', async () => {
    const { m, cache } = memCache();
    await analyzeGame(pool, '1. Nf3 Nf6 2. Ng1 Ng8 3. e4 *', 'w', PROFILES.rapide, { cache });
    // 3.e4 part de la position initiale, comme 1.Nf3 : deux coups joués différents, donc deux entrées.
    const start = [...m.keys()].filter(k => k.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -|'));
    expect(start.sort()).toEqual(['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -|e2e4', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -|g1f3']);
  }, 30_000);

  test('un calcul plus profond sert un profil moins exigeant, pas l\'inverse', async () => {
    const { cache } = memCache();
    await analyzeGame(pool, PGN, 'w', PROFILES.rapide, { cache });
    const c = counting();
    const deeper = await analyzeGame(c.pool, PGN, 'w', { depth: 14, movetime: 150 }, { cache });
    expect(c.calls).toBe(10);
    expect(deeper.fromCache).toBe(0);
    const c2 = counting();
    const shallow = await analyzeGame(c2.pool, PGN, 'w', PROFILES.rapide, { cache });
    expect(c2.calls).toBe(0);
    expect(shallow.plies).toEqual(deeper.plies);
  }, 30_000);

  test('une analyse interrompue reprend où elle s\'était arrêtée', async () => {
    const { m, cache } = memCache();
    const long = '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 h6 7. Bh4 b6 8. cxd5 Nxd5 *';
    const ac = new AbortController();
    let done = 0;
    const p = analyzeGame(pool, long, 'w', PROFILES.standard, { cache, signal: ac.signal, onProgress: d => { done = d; if (d >= 5) ac.abort(); } });
    await expect(p).rejects.toBeInstanceOf(AbortError);
    const kept = m.size;
    expect(kept).toBeGreaterThanOrEqual(5);
    expect(kept).toBeLessThan(16);
    const c = counting();
    const r = await analyzeGame(c.pool, long, 'w', PROFILES.standard, { cache });
    expect(r.fromCache).toBe(kept);
    expect(c.calls).toBe(16 - kept);
    expect(r.plies).toHaveLength(16);
    expect(done).toBeGreaterThanOrEqual(5);
  }, 60_000);
});

test('les fichiers du moteur servis par l\'application sont ceux du paquet installé', () => {
  for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm'])
    expect(readFileSync('public/engine/' + f).equals(readFileSync('node_modules/stockfish/bin/' + f))).toBe(true);
});

test('profil Expert : le moteur complet s\'identifie, trouve le mat en un, et son réseau diffère du lite', async () => {
  const full = new UciEngine(nodeTransport('full'));
  const lite = new UciEngine(nodeTransport());
  await Promise.all([full.init(), lite.init()]);
  expect(full.name).toMatch(/^Stockfish 19/);
  expect(full.name).not.toMatch(/Lite/);
  expect(full.network).toMatch(/^nn-\w+\.nnue$/);
  expect(full.network).not.toBe(lite.network);
  const r = await full.search('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', { depth: 10, movetime: 2000 });
  expect(r.move).toBe('a1a8');
  expect(r.score).toEqual({ mate: 1 });
  full.terminate();
  lite.terminate();
}, 60_000);

test('le profil Expert utilise le moteur complet, les autres le lite', () => {
  expect(engineOf('expert')).toBe('full');
  for (const n of ['rapide', 'standard', 'approfondi', 'personnalise'] as const) expect(engineOf(n)).toBe('lite');
  expect(PROFILES.expert.depth).toBeGreaterThanOrEqual(24);
});

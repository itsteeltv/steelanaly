// Analyse d'une partie avec le groupe de moteurs. Sans dépendance au navigateur : testée sous Node
// avec le vrai moteur (tests/engine/).
import { Chess } from 'chess.js';
import { explainPly } from '../domain/analysis/explain';
import * as M from '../domain/analysis/metrics';
import type { CachedPly, Color, Ply, Summary } from '../domain/types';
import type { EnginePool, Limits, SearchResult, UciEngine } from './uci';

export interface Profile { depth: number; movetime: number }
export type EngineKind = 'lite' | 'full';

/**
 * Profondeur visée et plafond de temps par recherche (docs/ARCHITECTURE.md §4.1). Le profil Expert
 * utilise le moteur complet (réseau plus grand, plus fort, plus lent à charger et à calculer).
 */
export const PROFILES = {
  rapide: { label: 'Rapide', depth: 12, movetime: 100 },
  standard: { label: 'Standard', depth: 16, movetime: 300 },
  approfondi: { label: 'Approfondi', depth: 20, movetime: 2000 },
  expert: { label: 'Expert', depth: 24, movetime: 5000 },
} as const;
export type ProfileName = keyof typeof PROFILES | 'personnalise';

/** Moteur d'un profil : complet pour Expert, lite pour les autres (personnalisé compris). */
export const engineOf = (name: ProfileName): EngineKind => (name === 'expert' ? 'full' : 'lite');

/** Délai maximal d'un demi-coup (deux recherches au plus), marge large pour les machines lentes. */
export const timeoutFor = (p: Profile) => 6 * p.movetime + 10_000;

export interface PlyEval { best: SearchResult; played: SearchResult }

/**
 * Le meilleur coup et le coup joué, évalués depuis la même position à la même profondeur :
 * une recherche normale, puis, si le moteur préfère un autre coup, une recherche restreinte au
 * coup joué. Les deux scores sont du point de vue du joueur qui va jouer.
 */
export async function evalPly(e: UciEngine, fen: string, played: string, p: Profile, signal?: AbortSignal): Promise<PlyEval> {
  const lim: Limits = { depth: p.depth, movetime: p.movetime };
  const best = await e.search(fen, lim, signal);
  if (best.move === played) return { best, played: best };
  return { best, played: await e.search(fen, { ...lim, searchmoves: [played] }, signal) };
}

function moveInfo(fen: string, uci: string | null | undefined) {
  if (!uci) return null;
  try {
    const mv = new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return { san: mv.san, captured: mv.captured || null, from: mv.from, to: mv.to };
  } catch {
    return null;
  }
}

// Horodatages chess.com : un {[%clk ...]} par demi-coup, dans l'ordre.
const clockSeconds = (pgn: string) => [...pgn.matchAll(/\[%clk ([0-9:.]+)\]/g)].map(m => M.parseClock(m[1]));

export interface GameAnalysis {
  plies: Ply[];
  summary: Summary;
  depthMin: number;
  depthAvg: number;
  /** Demi-coups relus du cache au lieu d'être calculés. */
  fromCache: number;
}

/** Stockage des évaluations par position et coup joué (IndexedDB dans l'application). */
export interface PlyCache {
  get(fen: string, move: string): Promise<CachedPly | undefined>;
  put(entry: CachedPly): Promise<void>;
}

export interface AnalyzeOptions {
  signal?: AbortSignal;
  priority?: number;
  onProgress?: (done: number, total: number) => void;
  /** Chaque demi-coup calculé y est écrit aussitôt : une analyse interrompue reprend sans recalcul. */
  cache?: PlyCache;
}

/** Position sans les compteurs de coups : la même position atteinte à un autre moment a la même clé. */
export const positionKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

/**
 * Une entrée sert si elle a été calculée au moins aussi profondément et aussi longtemps que demandé.
 * Meilleur coup et coup joué y viennent toujours de la même recherche : la comparaison reste juste.
 */
const serves = (c: CachedPly, p: Profile) => c.depth >= p.depth && c.movetime >= p.movetime;

/** Analyse une partie. `color` = le joueur étudié. Lève `AbortError` si `signal` est interrompu. */
export async function analyzeGame(pool: EnginePool, pgn: string, color: Color, p: Profile, opt: AnalyzeOptions = {}): Promise<GameAnalysis> {
  const chess = new Chess();
  chess.loadPgn(pgn);
  const hist = chess.history({ verbose: true });
  if (!hist.length) throw new Error('partie vide');

  const headers = chess.getHeaders();
  const inc = M.incrementOf(headers.TimeControl);
  // "600+5" -> 600, "180" -> 180, "1/86400" (par correspondance) -> pas de temps par coup
  const base = /\//.test(headers.TimeControl || '') ? 0 : parseInt(headers.TimeControl, 10) || 0;
  const clocks = clockSeconds(pgn);

  let done = 0;
  opt.onProgress?.(0, hist.length);
  // Une tâche par demi-coup ; les moteurs du groupe se les partagent. Au premier échec, les autres
  // tâches de la partie sont annulées au lieu d'occuper les moteurs pour rien.
  const ac = new AbortController();
  const stop = () => ac.abort();
  opt.signal?.addEventListener('abort', stop);
  let evals: PlyEval[];
  let fromCache = 0;
  const one = async (fen: string, move: string): Promise<PlyEval> => {
    const key = positionKey(fen);
    const hit = await opt.cache?.get(key, move);
    if (hit && serves(hit, p)) { fromCache++; return hit; }
    const r = await pool.run(e => evalPly(e, fen, move, p, ac.signal), { priority: opt.priority, signal: ac.signal, timeoutMs: timeoutFor(p) });
    // On garde le calcul le plus exigeant : un profil rapide n'écrase pas un approfondi.
    if (!hit || (p.depth >= hit.depth && p.movetime >= hit.movetime))
      await opt.cache?.put({ fen: key, move, depth: p.depth, movetime: p.movetime, best: r.best, played: r.played });
    return r;
  };
  try {
    evals = await Promise.all(hist.map(h => one(h.before, h.lan)
      .then(r => { opt.onProgress?.(++done, hist.length); return r; }, err => { stop(); throw err; })));
  } finally {
    opt.signal?.removeEventListener('abort', stop);
  }

  const plies = hist.map((h, i): Ply => {
    const { best: b, played: pl } = evals[i];
    const cpBefore = M.scoreToCp(b.score);
    const cpAfter = M.scoreToCp(pl.score);
    // Même recherche : le coup joué ne peut dépasser le meilleur que par un écart de profondeur.
    const wpLoss = Math.max(0, M.winPct(cpBefore) - M.winPct(cpAfter));
    const isBest = b.move === h.lan;
    const tag = M.classifyMove(wpLoss, isBest, b.score, pl.score);
    const best = isBest ? null : moveInfo(h.before, b.move);
    const reply = moveInfo(h.after, pl.pv[1]);

    let secs: number | null = null;
    if (clocks.length === hist.length && base) {
      const prev = i >= 2 ? clocks[i - 2] : base;
      secs = Math.max(0, Math.round((prev - clocks[i] + (i >= 2 ? inc : 0)) * 10) / 10);
    }

    return {
      n: i, moveNo: Math.floor(i / 2) + 1, color: h.color, san: h.san, lan: h.lan, from: h.from, to: h.to,
      cpBefore, cpAfter, cpLoss: Math.max(0, cpBefore - cpAfter), wpLoss, tag,
      best: best ? best.san : null, bestFrom: best ? best.from : null, bestTo: best ? best.to : null,
      replySan: reply ? reply.san : null,
      phase: M.phaseOf(h.before, i), secs, threat: null,
      evBest: M.toWhite(b.score, h.color), evPlayed: M.toWhite(pl.score, h.color),
      depth: Math.min(b.depth, pl.depth), pvBest: b.pv, pvPlayed: pl.pv,
    };
  });
  // Motif de chaque faute : mat, matériel perdu ou gain manqué, démontrés par les variantes.
  plies.forEach((q, i) => {
    q.threat = explainPly(hist[i].before, q, i ? { fen: hist[i - 1].before, lan: hist[i - 1].lan } : null)?.threat ?? null;
  });

  const depths = plies.map(q => q.depth!);
  return {
    plies,
    summary: M.summarize(plies, color),
    depthMin: Math.min(...depths),
    depthAvg: Math.round(10 * depths.reduce((a, b) => a + b, 0) / depths.length) / 10,
    fromCache,
  };
}

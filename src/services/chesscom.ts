// API publique de chess.com : profil, statistiques, archives mensuelles de parties.
import { DRAWS, openingName } from '../domain/analysis/metrics';
import type { Game } from '../domain/types';
import { getGames, getSetting, putGames, setSetting, type Db } from '../data/db';

const API = 'https://api.chess.com/pub/player/';

interface ApiSide { username: string; rating?: number; result: string }
export interface ApiGame {
  url: string; pgn?: string; end_time: number; time_class: string; rules: string;
  white: ApiSide; black: ApiSide; accuracies?: { white: number; black: number };
}
export interface ApiProfile { username: string; name?: string }
export type ApiStats = Record<string, { last?: { rating?: number } } | undefined>;
export interface StoredProfile { profile: ApiProfile; stats: ApiStats; at: number }

/** `https://www.chess.com/game/live/123` -> `cc:live/123` (aussi utilisé pour les PGN exportés de chess.com). */
export const gameId = (url: string): string => {
  const m = /chess\.com\/game\/(live|daily)\/(\d+)/.exec(url);
  return m ? `cc:${m[1]}/${m[2]}` : 'cc:' + url;
};

export function toGame(g: ApiGame, user: string): Game {
  const color = g.white.username.toLowerCase() === user ? 'w' : 'b';
  const me = color === 'w' ? g.white : g.black;
  const opp = color === 'w' ? g.black : g.white;
  const outcome = me.result === 'win' ? 'w' : DRAWS.has(me.result) ? 'd' : 'l';
  return {
    id: gameId(g.url), source: 'chesscom', player: user, color, outcome,
    reason: outcome === 'w' ? opp.result : me.result,
    white: { name: g.white.username, rating: g.white.rating ?? null },
    black: { name: g.black.username, rating: g.black.rating ?? null },
    endTime: g.end_time * 1000,
    timeClass: g.time_class,
    opening: openingName(g.pgn ?? ''),
    ccAccuracy: g.accuracies ? g.accuracies[color === 'w' ? 'white' : 'black'] : null,
    url: g.url,
    pgn: g.pgn ?? '',
  };
}

const ym = (d: Date) => d.getUTCFullYear() + '/' + String(d.getUTCMonth() + 1).padStart(2, '0');

/**
 * Archives à télécharger : le mois courant et les `months` mois calendaires précédents
 * (999 = tout), moins les mois terminés déjà téléchargés (`done`, au format `AAAA/MM`).
 */
export function monthsToFetch(archives: string[], months: number, now: Date, done: string[]): string[] {
  const from = months >= 999 ? '' : ym(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, 1)));
  return archives.filter(url => {
    const key = url.slice(-7);
    return key >= from && !done.includes(key);
  });
}

async function httpJson(url: string): Promise<unknown> {
  let r: Response;
  try {
    r = await fetch(url);
  } catch {
    throw new Error('chess.com est injoignable (hors ligne ?). Tes parties déjà enregistrées restent disponibles.');
  }
  if (!r.ok) throw new Error(r.status === 404 ? 'pseudo introuvable sur chess.com' : 'erreur réseau ' + r.status);
  return r.json();
}

interface SyncDeps {
  fetchJson?: (url: string) => Promise<unknown>;
  now?: Date;
  onProgress?: (done: number, total: number) => void;
}

/** Télécharge les parties manquantes d'un joueur et les enregistre. Il devient le joueur actif. */
export async function syncPlayer(db: Db, pseudo: string, months: number, deps: SyncDeps = {}) {
  const { fetchJson = httpJson, now = new Date(), onProgress } = deps;
  const user = pseudo.trim().toLowerCase();
  const [profile, stats] = await Promise.all([
    fetchJson(API + user) as Promise<ApiProfile>,
    (fetchJson(API + user + '/stats') as Promise<ApiStats>).catch(() => ({}) as ApiStats),
  ]);
  const { archives } = await fetchJson(API + user + '/games/archives') as { archives: string[] };

  const doneKey = 'cc:done:' + user;
  const done = (await getSetting<string[]>(db, doneKey)) ?? [];
  const urls = monthsToFetch(archives, months, now, done);
  let added = 0;
  for (const [i, url] of urls.entries()) {
    onProgress?.(i + 1, urls.length);
    const month = await fetchJson(url) as { games: ApiGame[] };
    const games = month.games.filter(g => g.rules === 'chess' && g.pgn).map(g => toGame(g, user));
    added += (await putGames(db, games, true)).added;
    // un mois terminé ne changera plus : inutile de le redemander
    if (url.slice(-7) < ym(now)) {
      done.push(url.slice(-7));
      await setSetting(db, doneKey, done);
    }
  }

  const total = (await getGames(db, user)).length;
  if (!total) throw new Error('aucune partie publique sur ce compte pour cette période');
  await setSetting(db, 'player', user);
  await setSetting(db, 'profile:' + user, { profile, stats, at: now.getTime() } satisfies StoredProfile);
  return { profile, stats, added, total };
}

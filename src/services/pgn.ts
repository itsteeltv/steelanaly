// Import de fichiers PGN (une ou plusieurs parties). Le fichier est une donnée non fiable :
// chaque partie est validée par chess.js, et une partie refusée n'interrompt pas l'import.
import { Chess } from 'chess.js';
import { openingName, timeClassOf } from '../domain/analysis/metrics';
import type { Color, Game } from '../domain/types';
import { gameId } from './chesscom';

/** Point de vue de l'import : le joueur est reconnu par son nom, ou joue toujours une couleur. */
export type Pov = { names: string[] } | { color: Color };

export interface ImportError {
  /** Rang de la partie dans le fichier, à partir de 1. */
  index: number;
  label: string;
  reason: string;
}

/** Une partie commence à la première ligne d'en-tête qui suit une ligne vide. */
export const splitPgn = (text: string): string[] =>
  text.replace(/\r/g, '').split(/\n\s*\n(?=\[)/).map(s => s.trim()).filter(Boolean);

const TERMINATION: [RegExp, string][] = [
  [/time.*insufficient/i, 'timevsinsufficient'], [/on time|time forfeit|timeout/i, 'timeout'],
  [/abandoned/i, 'abandoned'], [/resign/i, 'resigned'], [/agree/i, 'agreed'], [/50/, '50move'],
  [/repetition/i, 'repetition'], [/insufficient/i, 'insufficient'],
];

// ponytail: empreinte 53 bits non cryptographique (cyrb53), suffisante pour dédoublonner
// des parties personnelles ; passer à SHA-256 si la base dépasse le million de parties.
function hash(s: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

function pgnTime(h: Record<string, string>): number {
  const d = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(h.UTCDate || h.Date || '');
  if (!d) return 0;
  const t = /^(\d{2}):(\d{2}):(\d{2})/.exec(h.UTCTime || '');
  return Date.UTC(+d[1], +d[2] - 1, +d[3], t ? +t[1] : 0, t ? +t[2] : 0, t ? +t[3] : 0);
}

/** Renvoie la partie, ou la raison du refus. */
function parseOne(pgn: string, pov: Pov, player: string): Game | string {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
  } catch (e) {
    return 'PGN illisible : ' + (e as Error).message;
  }
  const h = chess.getHeaders();
  const sans = chess.history();
  if (!sans.length) return 'partie sans coup';
  const res = h.Result;
  if (res !== '1-0' && res !== '0-1' && res !== '1/2-1/2') return 'partie sans résultat (en-tête Result absent ou « * »)';

  let color: Color;
  if ('color' in pov) color = pov.color;
  else {
    const mine = (n?: string) => !!n && pov.names.includes(n.trim().toLowerCase());
    if (mine(h.White)) color = 'w';
    else if (mine(h.Black)) color = 'b';
    else return 'ton nom n\'apparaît ni chez les blancs ni chez les noirs';
  }

  const reason = chess.isCheckmate() ? 'checkmated' : chess.isStalemate() ? 'stalemate'
    : TERMINATION.find(([re]) => re.test(h.Termination || ''))?.[1] ?? 'inconnue';
  const link = h.Link || h.Site || '';
  const side = (name?: string, elo?: string) => ({ name: name || '?', rating: parseInt(elo || '', 10) || null });

  return {
    id: /chess\.com\/game\//.test(link) ? gameId(link) : 'pgn:' + hash([h.White, h.Black, h.Date, res, sans.join(' ')].join('|')),
    source: 'pgn', player, color,
    outcome: res === '1/2-1/2' ? 'd' : (res === '1-0') === (color === 'w') ? 'w' : 'l',
    reason,
    white: side(h.White, h.WhiteElo), black: side(h.Black, h.BlackElo),
    endTime: pgnTime(h),
    timeClass: timeClassOf(h.TimeControl),
    opening: h.ECOUrl ? openingName(pgn) : h.Opening || (h.ECO ? 'ECO ' + h.ECO : 'Inconnue'),
    ccAccuracy: null,
    url: /^https?:\/\//.test(link) ? link : null,
    pgn,
  };
}

const tag = (pgn: string, name: string) => new RegExp('\\[' + name + ' "([^"]*)"\\]').exec(pgn)?.[1] ?? '?';

/** `player` : joueur étudié auquel rattacher les parties importées. */
export function importPgn(text: string, pov: Pov, player: string): { games: Game[]; errors: ImportError[]; duplicates: number } {
  const normalized: Pov = 'names' in pov ? { names: pov.names.map(n => n.trim().toLowerCase()).filter(Boolean) } : pov;
  const games: Game[] = [], errors: ImportError[] = [], seen = new Set<string>();
  let duplicates = 0;
  splitPgn(text).forEach((pgn, i) => {
    const r = parseOne(pgn, normalized, player);
    if (typeof r === 'string') errors.push({ index: i + 1, label: tag(pgn, 'White') + ' — ' + tag(pgn, 'Black'), reason: r });
    else if (seen.has(r.id)) duplicates++;
    else { seen.add(r.id); games.push(r); }
  });
  return { games, errors, duplicates };
}

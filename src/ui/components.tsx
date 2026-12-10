// Composants et aides d'affichage partagés par les écrans.
import type { ComponentChildren } from 'preact';
import * as M from '../domain/analysis/metrics';
import type { Advice, Score, Tag } from '../domain/types';

export const pct = (x: number, t: number) => (t ? (100 * x / t).toFixed(0) : '0');
export const plural = (n: number, one: string, many = one + 's') => n + ' ' + (n > 1 ? many : one);
export const frDate = (ms: number) => (ms ? new Date(ms).toLocaleDateString('fr-FR') : 'date inconnue');
export const RES = { w: 'gagné', l: 'perdu', d: 'nulle' } as const;

export function fmtCp(cp: number): string {
  if (cp >= M.MATE_CP) return '#';
  if (cp <= -M.MATE_CP) return '-#';
  return (cp > 0 ? '+' : '') + (cp / 100).toFixed(2);
}

/** Score du point de vue des blancs : « +0.35 », « #3 » (les blancs matent en 3), « #-2 ». */
export const fmtScore = (s: Score | null | undefined): string =>
  !s ? '?' : s.mate !== undefined ? '#' + s.mate : fmtCp(s.cp);

export const Card = ({ value, label }: { value: ComponentChildren; label: string }) =>
  <div class="card"><b>{value}</b><span>{label}</span></div>;

export const AdviceList = ({ id, list }: { id: string; list: Advice[] }) =>
  <ol id={id} class="advice">
    {list.map(x => <li>
      <b>{x.t}</b>
      {x.why && <p><span class="lbl">Constat</span>{x.why}</p>}
      {x.how && <p><span class="lbl ok">Piste de travail</span>{x.how}</p>}
    </li>)}
  </ol>;

/** État vide : dit ce qui manque et propose l'action suivante. */
export const Empty = ({ id, children }: { id?: string; children: ComponentChildren }) =>
  <p id={id} class="empty">{children}</p>;

export const Loading = () => <p class="muted" aria-busy="true">Chargement…</p>;

/** Fait télécharger un objet au format JSON. */
export function downloadJson(name: string, data: unknown): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/* -------------------------------------------------------------- échiquier ---- */

const GLYPH: Record<string, string> = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };
const FILES = 'abcdefgh';
const BADGED = new Set<Tag>(['meilleur', 'imprecision', 'erreur', 'gaffe']);

export interface Highlight { from: string; to: string; bFrom?: string | null; bTo?: string | null; tag?: Tag | null }

export function Board({ fen, flip, hl }: { fen: string; flip: boolean; hl: Highlight | null }) {
  const grid = fen.split(' ')[0].split('/').map(row =>
    [...row].flatMap(ch => (ch >= '1' && ch <= '8' ? Array<string | null>(+ch).fill(null) : [ch])));
  const squares = [];
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const r = flip ? 7 - i : i;      // r = 0 -> 8e rangée
      const c = flip ? 7 - j : j;
      const sq = FILES[c] + (8 - r);
      const p = grid[r][c];
      const cls = ['sq', (r + c) % 2 ? 'd' : 'l'];
      if (p) cls.push(p === p.toUpperCase() ? 'w' : 'b');
      if (hl && (hl.from === sq || hl.to === sq)) cls.push('played');
      else if (hl && (hl.bFrom === sq || hl.bTo === sq)) cls.push('best');
      squares.push(
        <div class={cls.join(' ')} data-sq={sq} data-f={i === 7 ? FILES[c] : undefined} data-r={j === 0 ? 8 - r : undefined}>
          {p && <span class="pc">{GLYPH[p.toLowerCase()]}</span>}
          {hl && hl.to === sq && hl.tag && BADGED.has(hl.tag) && <i class={'badge t-' + hl.tag}>{M.TAGS[hl.tag].sym}</i>}
        </div>);
    }
  }
  return <div id="board" class="board" role="img" aria-label="Échiquier">{squares}</div>;
}

/* -------------------------------------------------- graphique d'évaluation ---- */

/**
 * Courbe des chances de gain des blancs (zone claire) position par position. Un clic amène à la
 * position ; les erreurs et gaffes sont marquées d'un trait de leur couleur ; `at` : position affichée.
 */
export function EvalGraph({ curve, at, marks, onPick }: { curve: number[]; at: number; marks: { n: number; tag: Tag }[]; onPick: (pos: number) => void }) {
  const W = Math.max(1, curve.length - 1);
  const pts = curve.map((w, i) => i + ',' + (100 - w).toFixed(2)).join(' ');
  const pick = (e: MouseEvent) => {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    onPick(Math.round(((e.clientX - r.left) / r.width) * W));
  };
  return <svg id="evalGraph" class="evalgraph" viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" onClick={pick}
    role="img" aria-label={`Chances de gain des blancs sur ${W} demi-coups ; un clic amène à la position`}>
    <rect x="0" y="0" width={W} height="100" class="eg-bg" />
    <polygon points={`0,100 ${pts} ${W},100`} class="eg-white" />
    <line x1="0" y1="50" x2={W} y2="50" class="eg-mid" />
    {marks.map(m => <line x1={m.n + 1} y1="0" x2={m.n + 1} y2="100" class={'eg-mark t-' + m.tag} />)}
    <line x1={at} y1="0" x2={at} y2="100" class="eg-at" />
  </svg>;
}

// Calibrage de la classification sur le jeu de référence (`npm run calibrate`, plusieurs minutes).
// Analyse chaque partie aux profils standard et approfondi avec le vrai moteur, puis évalue
// plusieurs jeux de seuils sur ces mêmes analyses. Rapport : tests/calibration/report.md.
import { writeFileSync } from 'node:fs';
import { afterAll, expect, test } from 'vitest';
import * as M from '../../src/domain/analysis/metrics';
import type { CachedPly, Ply, Tag } from '../../src/domain/types';
import { analyzeGame, PROFILES, type PlyCache, type Profile } from '../../src/engine/analyze';
import { EnginePool } from '../../src/engine/uci';
import { nodeTransport } from '../engine/node-engine';
import { MINIATURES, REAL, THEORY, label, type RefGame } from '../reference/reference';

const SETS: Record<string, M.Thresholds> = {
  'provisoires (0,5 / 1,5 / 3 — 5 / 10 / 20)': { excellent: 0.5, bien: 1.5, bon: 3, imprecision: 5, erreur: 10, gaffe: 20 },
  'retenus (2 / 3 / 4 — 5 / 10 / 15)': M.THRESHOLDS,
};
/** Le jeu retenu (celui de l'application), dont les critères sont vérifiés ci-dessous. */
const CHOSEN = 'retenus (2 / 3 / 4 — 5 / 10 / 15)';
/**
 * Seuil de stabilité (docs/ROADMAP.md) : 85 % des coups au même niveau de faute (sans faute,
 * imprécision, erreur, gaffe) — décision du 9 décembre 2026, les classes sans faute étant
 * indicatives — et 90 % des erreurs et gaffes confirmées.
 */
const SAME_LEVEL = 85, FAULTS_CONFIRMED = 90;
const level = (t: Tag) => (FAULTS.has(t) ? t : 'sans faute');

const FAULTS = new Set<Tag>(['imprecision', 'erreur', 'gaffe']);
const SERIOUS = new Set<Tag>(['erreur', 'gaffe']);
const ALL = [...THEORY, ...MINIATURES, ...REAL];

// Comme l'application : au plus 4 moteurs (src/engine/engine.ts).
const pool = new EnginePool(nodeTransport, 4);
afterAll(() => pool.terminate());

const mem = new Map<string, CachedPly>();
const cache: PlyCache = { get: async (f, m) => mem.get(f + '|' + m), put: async e => { mem.set(e.fen + '|' + e.move, e); } };

/** Classe d'un demi-coup déjà analysé, recalculée avec d'autres seuils. */
function tagWith(p: Ply, t: M.Thresholds): Tag {
  const mover = (s: Ply['evBest']) => M.toWhite(s ?? null, p.color);   // l'opération est sa propre inverse
  return M.classifyMove(p.wpLoss, p.pvBest?.[0] === p.lan, mover(p.evBest), mover(p.evPlayed), t);
}

async function analyzeAll(p: Profile) {
  const out = new Map<RefGame, Ply[]>();
  for (const g of ALL) out.set(g, (await analyzeGame(pool, g.pgn, 'w', p, { cache })).plies);
  return out;
}

const pct = (a: number, b: number) => (b ? 100 * a / b : 100);
const f1 = (x: number) => x.toFixed(1).replace('.', ',');

test('calibrage', async () => {
  const t0 = Date.now();
  const std = await analyzeAll(PROFILES.standard);
  const deep = await analyzeAll(PROFILES.approfondi);
  const minutes = (Date.now() - t0) / 60000;
  // Analyses brutes (non versionnées), pour étudier d'autres seuils sans relancer le moteur.
  writeFileSync(new URL('./analyses.json', import.meta.url), JSON.stringify(ALL.map(g => ({ name: g.name, std: std.get(g), deep: deep.get(g) }))));

  const depths = (m: Map<RefGame, Ply[]>) => [...m.values()].flat().map(p => p.depth!);
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const lines: string[] = [
    '# Rapport de calibrage', '',
    `Produit par \`npm run calibrate\` le ${new Date().toISOString().slice(0, 10)}, ${f1(minutes)} min, moteur ${pool.name} (${pool.network}), 4 moteurs en parallèle, comme dans l'application.`, '',
    `Jeu : ${THEORY.length} lignes théoriques, ${MINIATURES.length} miniatures à coups certains, ${REAL.length} parties réelles complètes ; ${depths(std).length} demi-coups.`, '',
    '| Profil | Profondeur visée | Atteinte : min | moyenne |', '| --- | --- | --- | --- |',
    `| standard | ${PROFILES.standard.depth} | ${Math.min(...depths(std))} | ${f1(avg(depths(std)))} |`,
    `| approfondi | ${PROFILES.approfondi.depth} | ${Math.min(...depths(deep))} | ${f1(avg(depths(deep)))} |`, '',
  ];
  const results: Record<string, { theory: string[]; misses: string[]; same: number; sameLevel: number; confirmed: number; serious: number }> = {};

  for (const [name, t] of Object.entries(SETS)) {
    const theory: string[] = [], misses: string[] = [];
    let same = 0, sameLevel = 0, total = 0, serious = 0, confirmed = 0;
    for (const g of ALL) {
      const s = std.get(g)!, d = deep.get(g)!;
      s.forEach((p, i) => {
        const a = tagWith(p, t), b = tagWith(d[i], t);
        const where = g.name + ' ' + label(p.moveNo, p.color, p.san);
        total++;
        if (a === b) same++;
        if (level(a) === level(b)) sameLevel++;
        if (SERIOUS.has(a)) { serious++; if (FAULTS.has(b)) confirmed++; }
        for (const [prof, tag] of [['standard', a], ['approfondi', b]] as const) {
          if (g.theory && FAULTS.has(tag)) theory.push(`${where} : ${M.TAGS[tag].label} (${prof})`);
          const e = g.expect?.find(x => x.move === label(p.moveNo, p.color, p.san));
          if (e && e.tag !== tag) misses.push(`${where} : ${M.TAGS[tag].label} au lieu de ${M.TAGS[e.tag].label} (${prof})`);
        }
      });
    }
    results[name] = { theory, misses, same: pct(same, total), sameLevel: pct(sameLevel, total), confirmed: pct(confirmed, serious), serious };
    lines.push(`## Seuils ${name}`, '',
      `- Coups théoriques classés comme fautes : **${theory.length}**${theory.map(x => '\n  - ' + x).join('')}`,
      `- Coups certains mal classés : **${misses.length}**${misses.map(x => '\n  - ' + x).join('')}`,
      `- Même niveau de faute entre standard et approfondi : **${f1(pct(sameLevel, total))} %** (${sameLevel} / ${total} ; exigé ${SAME_LEVEL} %)`,
      `- Même classe (sept classes, pour information) : ${f1(pct(same, total))} % (${same} / ${total})`,
      `- Erreurs et gaffes du profil standard restées au moins des imprécisions au profil approfondi : **${f1(pct(confirmed, serious))} %** (${confirmed} / ${serious} ; exigé ${FAULTS_CONFIRMED} %)`, '');
    const dist = (m: Map<RefGame, Ply[]>) => {
      const c = Object.fromEntries(Object.keys(M.TAGS).map(k => [k, 0])) as Record<Tag, number>;
      for (const g of REAL) for (const p of m.get(g)!) c[tagWith(p, t)]++;
      return c;
    };
    const ds = dist(std), dd = dist(deep);
    lines.push('Répartition des classes sur les parties réelles :', '', '| Classe | standard | approfondi |', '| --- | --- | --- |',
      ...(Object.keys(M.TAGS) as Tag[]).map(k => `| ${M.TAGS[k].label} | ${ds[k]} | ${dd[k]} |`), '');
  }
  writeFileSync(new URL('./report.md', import.meta.url), lines.join('\n') + '\n');

  const r = results[CHOSEN];
  expect(r.theory).toEqual([]);
  expect(r.misses).toEqual([]);
  expect(r.sameLevel).toBeGreaterThanOrEqual(SAME_LEVEL);
  expect(r.confirmed).toBeGreaterThanOrEqual(FAULTS_CONFIRMED);
}, 30 * 60_000);

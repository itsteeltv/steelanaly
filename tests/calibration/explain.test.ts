// Explications sur les parties réelles du jeu de référence (`npm run explain`, quelques minutes).
// Analyse chaque partie au profil standard avec le vrai moteur, explique chaque faute, vérifie
// quelques invariants et écrit un échantillon à relire : tests/calibration/explain-report.md.
import { writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { afterAll, expect, test } from 'vitest';
import * as E from '../../src/domain/analysis/explain';
import * as M from '../../src/domain/analysis/metrics';
import type { Tag } from '../../src/domain/types';
import { analyzeGame, PROFILES } from '../../src/engine/analyze';
import { EnginePool } from '../../src/engine/uci';
import { nodeTransport } from '../engine/node-engine';
import { MINIATURES, REAL, label } from '../reference/reference';

const pool = new EnginePool(nodeTransport, 4);
afterAll(() => pool.terminate());

const FAULTS = new Set<Tag>(['imprecision', 'erreur', 'gaffe']);
const RANK: Record<E.Certainty, number> = { certain: 0, probable: 1, indicatif: 2 };

test('explications des fautes sur les parties réelles', async () => {
  const t0 = Date.now();
  const rows: { where: string; tag: Tag; x: E.Explanation }[] = [];
  const problems: string[] = [];
  let good = 0, goodExplained = 0;
  const goodRows: { where: string; x: E.Explanation }[] = [];
  for (const g of [...MINIATURES, ...REAL]) {
    const { plies } = await analyzeGame(pool, g.pgn, 'w', PROFILES.standard);
    const c = new Chess();
    c.loadPgn(g.pgn);
    const hist = c.history({ verbose: true });
    plies.forEach((p, i) => {
      const x = E.explainPly(hist[i].before, p, i ? { fen: hist[i - 1].before, lan: hist[i - 1].lan } : null);
      const where = g.name + ' ' + label(p.moveNo, p.color, p.san);
      if (!x) { problems.push(where + ' : pas d\'explication malgré les variantes'); return; }
      if (x.threat !== p.threat) problems.push(where + ' : motif enregistré différent du motif expliqué');
      if (FAULTS.has(p.tag)) {
        rows.push({ where, tag: p.tag, x });
        if (!x.facts.length) problems.push(where + ' : faute sans aucun fait');
      } else {
        good++;
        if (x.facts.length) { goodExplained++; goodRows.push({ where, x }); }
        if (x.facts.some(f => f.certainty === 'indicatif')) problems.push(where + ' : explication indicative sur un coup sans faute');
      }
      for (const f of x.facts) if (/undefined|NaN|\?\)/.test(f.text)) problems.push(where + ' : texte mal formé : ' + f.text);
    });
  }

  const top = (x: E.Explanation) => x.facts.map(f => f.certainty).sort((a, b) => RANK[a] - RANK[b])[0];
  const by = (pred: (r: typeof rows[number]) => boolean) => rows.filter(pred).length;
  const kinds = new Map<string, number>();
  for (const r of rows) for (const f of r.x.facts) kinds.set(f.kind, (kinds.get(f.kind) ?? 0) + 1);
  const pct = (a: number, b: number) => (b ? (100 * a / b).toFixed(0) : '0') + ' %';
  const serious = rows.filter(r => r.tag !== 'imprecision');

  const lines = [
    '# Rapport des explications', '',
    `Produit par \`npm run explain\` le ${new Date().toISOString().slice(0, 10)}, ${((Date.now() - t0) / 60000).toFixed(1).replace('.', ',')} min, profil standard, moteur ${pool.name}.`, '',
    `Jeu : ${MINIATURES.length} miniatures et ${REAL.length} parties réelles (\`tests/reference/\`), les deux camps.`, '',
    '## Niveau de certitude le plus fort par faute', '',
    '| | certain | probable | indicatif seulement | total |', '| --- | --- | --- | --- | --- |',
    ...([['Toutes les fautes', rows], ['Erreurs et gaffes', serious], ['Imprécisions', rows.filter(r => r.tag === 'imprecision')]] as const).map(([name, rs]) =>
      `| ${name} | ${pct(rs.filter(r => top(r.x) === 'certain').length, rs.length)} | ${pct(rs.filter(r => top(r.x) === 'probable').length, rs.length)} | ${pct(rs.filter(r => top(r.x) === 'indicatif').length, rs.length)} | ${rs.length} |`),
    '',
    `Motif enregistré : matériel perdu ${by(r => r.x.threat === 'prise')}, gain manqué ${by(r => r.x.threat === 'gain_manque')}, mat permis ${by(r => r.x.threat === 'mat')}, mat manqué ${by(r => r.x.threat === 'mat_manque')}, aucun ${by(r => !r.x.threat)}.`, '',
    'Faits produits sur les fautes : ' + [...kinds].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ') + '.', '',
    `Coups sans faute portant une explication (mat, gain de matériel ou motif) : ${goodExplained} sur ${good}.`, '',
    `Anomalies : ${problems.length}${problems.map(p => '\n- ' + p).join('')}`, '',
    '## Toutes les erreurs et gaffes, à relire', '',
    ...serious.flatMap(r => [`**${r.where}** — ${M.TAGS[r.tag].label}`, '', ...r.x.facts.map(f => `- *${E.CERTAINTY[f.certainty].label}* — ${f.text}`), '']),
    '## Coups sans faute expliqués : un sur dix, à relire', '',
    ...goodRows.filter((_, k) => k % 10 === 0).flatMap(r => [`**${r.where}**`, '', ...r.x.facts.map(f => `- *${E.CERTAINTY[f.certainty].label}* — ${f.text}`), '']),
  ];
  writeFileSync(new URL('./explain-report.md', import.meta.url), lines.join('\n') + '\n');
  expect(problems).toEqual([]);
}, 30 * 60_000);

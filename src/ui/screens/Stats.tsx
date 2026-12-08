// Statistiques sans moteur : résultats, ouvertures, causes de fin de partie, conseils.
import * as M from '../../domain/analysis/metrics';
import { aggregate, scorePct } from '../../domain/stats/aggregate';
import { AdviceList, Card, Empty, Loading, pct } from '../components';
import { useLibrary } from '../store';

export function Stats() {
  const lib = useLibrary();
  if (!lib) return <Loading />;
  if (!lib.games.length) return <Empty>Aucune statistique à afficher : il n'y a pas encore de partie enregistrée. <a href="#/">Charger ou importer des parties</a></Empty>;

  const a = aggregate(lib.games);
  const ops = [...a.openings.entries()].sort((x, y) => y[1].n - x[1].n).slice(0, 12);
  const reasons = (obj: Record<string, number>, cls: string, lab: string, tot: number) =>
    Object.entries(obj).sort((x, y) => y[1] - x[1]).map(([k, v]) =>
      <tr><td class={'nw ' + cls}>{lab}</td><td>{M.REASONS[k] || k}</td><td class="num">{v}</td><td class="num">{pct(v, tot)} %</td></tr>);

  return <section id="reportSec">
    <h2>Rapport global <small id="reportCount">({a.n} parties, {lib.player})</small></h2>
    <div id="cards" class="cards">
      <Card value={a.n} label="parties" />
      <Card value={scorePct(a).toFixed(0) + ' %'} label="score" />
      <Card value={<><span class="res-w">{a.w}</span>/<span class="res-d">{a.d}</span>/<span class="res-l">{a.l}</span></>} label="v / n / d" />
      <Card value={scorePct(a.byColor.w).toFixed(0) + ' %'} label="score blancs" />
      <Card value={scorePct(a.byColor.b).toFixed(0) + ' %'} label="score noirs" />
      {a.accN > 0 && <Card value={(a.accSum / a.accN).toFixed(1) + ' %'} label="précision chess.com" />}
    </div>
    <div class="cols">
      <div>
        <h3>Ouvertures</h3>
        <div class="scroll"><table id="openings">
          <thead><tr><th>Ouverture</th><th class="num">n</th><th class="num">V</th><th class="num">N</th><th class="num">D</th><th class="num">score</th></tr></thead>
          <tbody>{ops.map(([k, o]) => <tr><td>{k}</td><td class="num">{o.n}</td><td class="num res-w">{o.w}</td><td class="num res-d">{o.d}</td><td class="num res-l">{o.l}</td><td class="num">{scorePct(o).toFixed(0)} %</td></tr>)}</tbody>
        </table></div>
      </div>
      <div>
        <h3>Causes de défaite et de victoire</h3>
        <div class="scroll"><table id="reasons">
          <thead><tr><th>Issue</th><th>Fin de partie</th><th class="num">n</th><th class="num">%</th></tr></thead>
          <tbody>{reasons(a.lossReasons, 'res-l', 'défaite', a.l)}{reasons(a.winReasons, 'res-w', 'victoire', a.w)}</tbody>
        </table></div>
      </div>
    </div>
    <h3>À travailler en priorité</h3>
    <AdviceList id="globalAdvice" list={M.globalAdvice(a)} />
  </section>;
}

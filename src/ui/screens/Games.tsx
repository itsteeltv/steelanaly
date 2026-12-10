// Parties : analyse moteur par lot, synthèse des parties analysées, liste filtrable.
import { useState } from 'preact/hooks';
import * as M from '../../domain/analysis/metrics';
import { pickBest } from '../../domain/stats/aggregate';
import type { Analysis, Game } from '../../domain/types';
import { AdviceList, Card, Empty, Loading, RES, frDate, plural } from '../components';
import { PROFILES, type ProfileName } from '../../engine/engine';
import { batch, label, profile, runBatch, stopBatch, upToDate, useLibrary } from '../store';

const PAGE = 300;

export function Games() {
  const lib = useLibrary();
  const b = batch.use();
  const pr = profile.use();
  const [f, setF] = useState({ cls: '', color: '', res: '', op: '' });
  const [n, setN] = useState('5');
  const [limit, setLimit] = useState(PAGE);
  if (!lib) return <Loading />;
  if (!lib.games.length) return <Empty>Aucune partie enregistrée. <a href="#/">Charger ou importer des parties</a></Empty>;

  const byGame = new Map<string, Analysis[]>();
  for (const a of lib.analyses) byGame.set(a.gameId, [...(byGame.get(a.gameId) ?? []), a]);
  const best = (g: Game) => pickBest(byGame.get(g.id) ?? []);

  const op = f.op.trim().toLowerCase();
  const view = lib.games.filter(g => (!f.cls || g.timeClass === f.cls) && (!f.color || g.color === f.color) &&
    (!f.res || g.outcome === f.res) && (!op || g.opening.toLowerCase().includes(op)));
  const shown = view.slice(0, limit);
  // Parties déjà analysées dont l'analyse n'est pas à jour pour ce profil : ancien moteur, anciens
  // détecteurs de motifs, ou profondeur inférieure. Ré-analysées par lot (les calculs déjà faits sont relus).
  const stale = lib.games.filter(g => byGame.has(g.id) && !upToDate(g, lib.analyses, pr));
  const classes = [...new Set(lib.games.map(g => g.timeClass))];
  const set = (k: keyof typeof f) => (e: Event) => { setF({ ...f, [k]: (e.currentTarget as HTMLInputElement).value }); setLimit(PAGE); };

  return <>
    <section id="batchSec">
      <h2>Analyse moteur</h2>
      <div class="row">
        <label>Profil
          <select id="profile" value={pr.name} onChange={e => {
            const name = e.currentTarget.value as ProfileName;
            profile.set(name === 'personnalise' ? { ...pr, name } : { name, ...PROFILES[name] });
          }}>
            {(Object.keys(PROFILES) as (keyof typeof PROFILES)[]).map(k =>
              <option value={k}>{PROFILES[k].label} — profondeur {PROFILES[k].depth}, {PROFILES[k].movetime} ms max</option>)}
            <option value="personnalise">Personnalisé</option>
          </select>
        </label>
        {pr.name === 'personnalise' && <>
          <label>Profondeur <input id="customDepth" type="number" min={1} max={40} value={pr.depth}
            onChange={e => profile.set({ ...pr, depth: Math.max(1, Math.min(40, Math.round(+e.currentTarget.value) || 1)) })} /></label>
          <label>Temps max (ms) <input id="customTime" type="number" min={50} max={60000} step={50} value={pr.movetime}
            onChange={e => profile.set({ ...pr, movetime: Math.max(50, Math.min(60000, Math.round(+e.currentTarget.value) || 50)) })} /></label>
        </>}
        <label>Parties
          <select id="batchN" value={n} onChange={e => setN(e.currentTarget.value)}>
            <option value="1">la plus récente</option>
            <option value="5">5 dernières</option>
            <option value="10">10 dernières</option>
            <option value="20">20 dernières</option>
          </select>
        </label>
        <button id="runBatch" type="button" class="primary" disabled={b.running} onClick={() => runBatch(view.slice(0, +n))}>Analyser (filtre courant)</button>
        {stale.length > 0 && <button id="updateBatch" type="button" disabled={b.running} onClick={() => runBatch(stale)}
          title="Analyses de l'ancien moteur, d'anciens détecteurs de motifs, ou moins profondes que ce profil">Mettre à jour les {stale.length} analyse{stale.length > 1 ? 's' : ''} pas à jour (profil {label(pr)})</button>}
        <button id="stopBatch" type="button" hidden={!b.running} onClick={stopBatch}>Arrêter</button>
        <progress id="prog" value={b.done} max={b.total} hidden={!b.running} />
        <span id="progTxt" class="muted">{b.running ? 'coup ' + b.done + '/' + b.total : ''}</span>
      </div>
      {pr.name === 'expert' && <p id="expertNote" class="note">Profil Expert : moteur Stockfish 19 complet (réseau plus grand et plus fort), 99 Mo chargés à la première utilisation, deux moteurs au plus en parallèle. Comptez plusieurs minutes par partie, jusqu'à une demi-heure pour une longue partie.</p>}
      <p class="note">Moteur : Stockfish 19 lite (Stockfish 19 complet pour le profil Expert), embarqué dans l'application (l'analyse fonctionne hors ligne). Le coup joué est comparé au meilleur coup depuis la même position, à la même profondeur. Seuils des classes calibrés sur un jeu de parties de référence ; les fautes (imprécision, erreur, gaffe) suivent les seuils de Lichess. Les analyses faites avec l'ancien moteur restent affichées tant que la partie n'est pas ré-analysée.</p>
      <Pooled pairs={lib.games.flatMap(g => { const a = best(g); return a ? [[g, a] as const] : []; })} />
    </section>

    <section id="gamesSec">
      <h2>Parties <small id="gamesCount">({shown.length} affichées sur {view.length}{view.length !== lib.games.length && ' filtrées, ' + lib.games.length + ' au total'})</small></h2>
      <div class="row filters">
        <select id="fClass" aria-label="Cadence" value={f.cls} onChange={set('cls')}>
          <option value="">toutes cadences</option>
          {classes.map(c => <option value={c}>{c}</option>)}
        </select>
        <select id="fColor" aria-label="Couleur" value={f.color} onChange={set('color')}>
          <option value="">les 2 couleurs</option>
          <option value="w">blancs</option>
          <option value="b">noirs</option>
        </select>
        <select id="fRes" aria-label="Résultat" value={f.res} onChange={set('res')}>
          <option value="">tous résultats</option>
          <option value="w">victoires</option>
          <option value="l">défaites</option>
          <option value="d">nulles</option>
        </select>
        <input id="fOpening" placeholder="filtrer par ouverture" autocomplete="off" aria-label="Filtrer par ouverture" value={f.op} onInput={set('op')} />
      </div>
      <div class="scroll tall"><table id="games">
        <thead><tr><th>Date</th><th>Cadence</th><th>Couleur</th><th>Adversaire</th><th>Résultat</th><th class="num">préc. c.com</th><th class="num">préc. moteur</th><th>Ouverture</th><th></th></tr></thead>
        <tbody>{shown.map(g => {
          const a = best(g), opp = g.color === 'w' ? g.black : g.white;
          return <tr>
            <td class="nw">{frDate(g.endTime)}</td>
            <td class="nw">{g.timeClass}</td>
            <td class="nw">{g.color === 'w' ? 'blancs' : 'noirs'}</td>
            <td>{opp.name} <span class="muted">{opp.rating ?? ''}</span></td>
            <td class={'nw res-' + g.outcome}>{RES[g.outcome]} <span class="muted">{M.REASONS[g.reason] || g.reason}</span></td>
            <td class="num">{g.ccAccuracy != null ? g.ccAccuracy.toFixed(1) : '—'}</td>
            <td class="num">{a ? a.summary.accuracy.toFixed(1) + ' %' : '—'}{a?.legacy && <abbr title="analyse reprise de l'ancienne application"> *</abbr>}</td>
            <td>{g.opening}</td>
            <td class="nw"><a class="btn" data-open href={'#/partie/' + encodeURIComponent(g.id)}>voir</a></td>
          </tr>;
        })}</tbody>
      </table></div>
      {!view.length && <Empty>Aucune partie ne correspond à ces filtres.</Empty>}
      {view.length > shown.length && <p><button id="more" type="button" onClick={() => setLimit(limit + PAGE)}>Afficher {Math.min(PAGE, view.length - shown.length)} parties de plus</button></p>}
    </section>
  </>;
}

/** Tendances sur toutes les parties analysées, calculées à partir des fiches (sans relire les coups). */
function Pooled({ pairs }: { pairs: (readonly [Game, Analysis])[] }) {
  if (!pairs.length) return <div id="pooled" hidden />;
  const s = M.mergeSummaries(pairs.map(([, a]) => a.summary));
  const games = pairs.length;
  const lostWinning = pairs.filter(([g, a]) => g.outcome === 'l' && a.summary.peak >= 200).length;
  const legacy = pairs.filter(([, a]) => a.legacy).length;
  const list = M.advice(s, {});
  if (lostWinning >= 2) list.unshift({
    t: lostWinning + ' parties perdues depuis une position gagnante',
    why: 'C\'est ta fuite principale : tu obtiens l\'avantage mais tu ne sais pas le transformer. Avec du matériel en plus on veut finir vite, on cherche le coup brillant, et on redonne du contre-jeu.',
    how: 'Méthode de conversion : échange les pièces (pas les pions), garde le roi adverse passif, ramène toutes tes pièces avant d\'attaquer, et accepte de jouer 20 coups techniques sans rien forcer.',
  });
  return <div id="pooled">
    <h3>Synthèse des parties analysées <small id="pooledCount">({plural(games, 'partie')}, {s.moves} coups)</small></h3>
    <div id="pooledCards" class="cards">
      <Card value={s.accuracy.toFixed(1) + ' %'} label="précision" />
      <Card value={s.acpl} label="cp perdus / coup" />
      <Card value={(s.counts.gaffe / games).toFixed(1)} label="gaffes / partie" />
      <Card value={(s.counts.erreur / games).toFixed(1)} label="erreurs / partie" />
      <Card value={s.phases.ouverture.acpl + ' / ' + s.phases.milieu.acpl + ' / ' + s.phases.finale.acpl} label="cp ouv / mil / fin" />
    </div>
    {legacy > 0 && <p class="note">Dont {plural(legacy, 'analyse reprise', 'analyses reprises')} de l'ancienne application.</p>}
    <AdviceList id="pooledAdvice" list={list} />
  </div>;
}

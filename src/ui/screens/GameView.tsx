// Vue d'une partie : échiquier, coups, détail du coup courant, bilan.
import { Chess } from 'chess.js';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { CERTAINTY, DETECTORS_VERSION, explainPly } from '../../domain/analysis/explain';
import * as M from '../../domain/analysis/metrics';
import { gameReview } from '../../domain/analysis/review';
import { pickBest } from '../../domain/stats/aggregate';
import type { Ply } from '../../domain/types';
import { getAnalysesFor, getGame, getPlies } from '../../data/db';
import { AdviceList, Board, Card, Empty, EvalGraph, Loading, RES, fmtCp, fmtScore, frDate } from '../components';
import { batch, label, profile, runBatch, upToDate, useData } from '../store';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function GameView({ id }: { id: string }) {
  const data = useData(async db => {
    const game = await getGame(db, id);
    if (!game) return { game: null, analyses: [], analysis: null, plies: null };
    const analyses = await getAnalysesFor(db, id);
    const analysis = pickBest(analyses);
    return { game, analyses, analysis, plies: analysis ? await getPlies(db, analysis) : null };
  }, [id]);
  const game = data?.game ?? null;
  const b = batch.use();
  const pr = profile.use();

  const hist = useMemo(() => {
    if (!game) return [];
    try {
      const c = new Chess();
      c.loadPgn(game.pgn);
      return c.history({ verbose: true });
    } catch {
      return [];
    }
  }, [game?.pgn]);

  // Bilan (courbe, bascule, cinq questions), calculé une fois par analyse : il explique chaque coup.
  // Analyses Stockfish 19 seulement : celles de l'ancien moteur n'ont pas de variantes.
  const review = useMemo(() => {
    const pl = data?.plies, g = data?.game, s = data?.analysis?.summary;
    if (!pl || !g || !s || pl.length !== hist.length || !pl[0]?.pvBest) return null;
    return gameReview(pl, hist.map(h => h.before), g.color, s, { outcome: g.outcome, reason: g.reason });
  }, [data, hist]);

  const [ply, setPly] = useState(0);
  const [flip, setFlip] = useState(false);
  const goTo = (n: number) => setPly(Math.max(0, Math.min(hist.length, n)));

  useEffect(() => { setPly(hist.length); setFlip(game?.color === 'b'); }, [game?.id, hist.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName ?? '')) return;
      if (e.key === 'ArrowLeft') setPly(p => Math.max(0, p - 1));
      else if (e.key === 'ArrowRight') setPly(p => Math.min(hist.length, p + 1));
      else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [hist.length]);

  useEffect(() => { document.querySelector('#moves tr.sel')?.scrollIntoView({ block: 'nearest' }); }, [ply]);

  if (!data) return <Loading />;
  if (!game) return <Empty>Partie introuvable : elle n'est pas enregistrée sur cet appareil. <a href="#/parties">Retour aux parties</a></Empty>;

  const { analysis, plies } = data;
  const s = analysis?.summary ?? null;
  const i = ply - 1;
  const move = i >= 0 ? hist[i] : null;
  const p: Ply | null = plies && i >= 0 ? plies[i] ?? null : null;
  const fen = move ? move.after : hist[0]?.before ?? START;
  // Éval après le coup, point de vue des blancs. Ancien moteur : déduite de `cpAfter`.
  const after = (q: Ply) => q.evPlayed !== undefined ? fmtScore(q.evPlayed) : fmtCp(q.color === 'w' ? q.cpAfter : -q.cpAfter);
  const cpWhite = p ? (p.evPlayed !== undefined ? M.scoreToCp(p.evPlayed) : p.color === 'w' ? p.cpAfter : -p.cpAfter) : 0;
  const head = (q: Ply) => q.moveNo + (q.color === 'w' ? '. ' : '... ') + q.san;
  // Explication recalculée à l'affichage à partir des variantes enregistrées : toujours celle des
  // détecteurs actuels, même pour une analyse antérieure. `null` : ancien moteur, sans variantes.
  const expl = review ? review.explanations[i] ?? null : p && move ? explainPly(move.before, p, i > 0 ? { fen: hist[i - 1].before, lan: hist[i - 1].lan } : null) : null;
  const motif = expl ? (expl.threat ? M.MOTIFS[expl.threat] : null) : p?.threat ? M.MOTIFS[p.threat] : null;
  // Analyse du moteur actuel, assez profonde, mais dont la synthèse vient d'anciens détecteurs.
  const staleMotifs = !!analysis?.engineName && analysis.depth >= pr.depth && analysis.detectors !== DETECTORS_VERSION;

  const cell = (k: number) => {
    if (k >= hist.length) return <td />;
    const q = plies?.[k];
    return <td class={'san' + (q ? ' t-' + q.tag : '')} data-ply={k + 1} onClick={() => goTo(k + 1)}>
      {hist[k].san}{q && q.tag !== 'meilleur' && M.TAGS[q.tag].sym && ' ' + M.TAGS[q.tag].sym}
      {q && <span class="ev">{after(q)}</span>}
    </td>;
  };

  return <section id="gameSec">
    <p><a href="#/parties">← Retour aux parties</a></p>
    <h2 id="gameTitle">
      {game.white.name} ({game.white.rating ?? '?'}) — {game.black.name} ({game.black.rating ?? '?'}) · {game.timeClass} · {frDate(game.endTime)} · <span class={'res-' + game.outcome}>{RES[game.outcome]}</span>
    </h2>
    {!hist.length && <Empty>Le PGN de cette partie est illisible : impossible de la rejouer.</Empty>}
    {!upToDate(game, data.analyses, pr) && hist.length > 0 && <p class="row">
      <button id="analyzeThis" type="button" class="primary" disabled={b.running} onClick={() => runBatch([game], 1)}>{staleMotifs ? 'Mettre à jour l\'analyse' : analysis && !analysis.engineName ? 'Ré-analyser' : 'Analyser'} cette partie (profil {label(pr)})</button>
      <span class="muted">{b.running ? 'coup ' + b.done + '/' + b.total : !analysis ? 'Pas encore analysée par le moteur.'
        : staleMotifs ? 'Le bilan compte les motifs avec l\'ancien détecteur ; la mise à jour relit les calculs déjà faits.'
        : analysis.engineName ? 'Une analyse moins profonde est affichée.' : ''}</span>
    </p>}
    {analysis && !analysis.engineName && <p id="oldEngine" class="note">
      {analysis.legacy ? 'Analyse reprise de l\'ancienne application' : 'Analyse faite avec l\'ancien moteur'} (Stockfish 2019, profondeur {analysis.depth}).
      Ce moteur signalait des fautes à tort, surtout dans l'ouverture : une nouvelle analyse est conseillée.</p>}
    {analysis?.engineName && <p id="engineInfo" class="muted">
      {analysis.engineName} · profil {analysis.profile === 'personnalise' ? 'personnalisé' : analysis.profile} · profondeur visée {analysis.depth}, atteinte {analysis.depthMin === analysis.depth ? analysis.depthMin : 'de ' + analysis.depthMin + ' à ' + analysis.depth + ' (moyenne ' + analysis.depthAvg + ')'}</p>}

    <div class="game">
      <div class="boardWrap">
        <div class="evalbar" role="meter" aria-label="Avantage des blancs" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(M.winPct(cpWhite))}>
          <div id="evalFill" style={{ width: M.winPct(cpWhite).toFixed(1) + '%' }} />
        </div>
        <Board fen={fen} flip={flip} hl={move ? { from: move.from, to: move.to, bFrom: p?.tag === 'meilleur' ? null : p?.bestFrom, bTo: p?.tag === 'meilleur' ? null : p?.bestTo, tag: p?.tag } : null} />
        <div class="row nav">
          <button id="first" type="button" aria-label="Début de la partie" onClick={() => goTo(0)}>|&lt;</button>
          <button id="prev" type="button" aria-label="Coup précédent (flèche gauche)" onClick={() => goTo(ply - 1)}>&lt;</button>
          <button id="next" type="button" aria-label="Coup suivant (flèche droite)" onClick={() => goTo(ply + 1)}>&gt;</button>
          <button id="last" type="button" aria-label="Fin de la partie" onClick={() => goTo(hist.length)}>&gt;|</button>
          <button id="flip" type="button" onClick={() => setFlip(!flip)}>retourner</button>
          {game.url && /^https:\/\//.test(game.url) && <a id="chesscom" href={game.url} target="_blank" rel="noopener noreferrer">voir la partie d'origine</a>}
        </div>
        <div class="legend">
          <span class="t-meilleur">★ meilleur</span>
          <span class="t-excellent" title="Classe indicative : à ce niveau d'écart, le moteur lui-même change souvent d'avis">excellent</span>
          <span class="t-bien" title="Classe indicative">bon coup</span>
          <span class="t-bon" title="Classe indicative">correct</span>
          <span class="muted">(ces trois-là : indicatifs)</span>
          <span class="t-imprecision">?! imprécision</span>
          <span class="t-erreur">? erreur</span>
          <span class="t-gaffe">?? gaffe</span>
        </div>
        <div class="legend">
          <span class="muted">Certitude des explications :</span>
          {(Object.keys(CERTAINTY) as (keyof typeof CERTAINTY)[]).map(c => <span title={CERTAINTY[c].help}><span class={'cert c-' + c}>{CERTAINTY[c].label}</span></span>)}
        </div>
      </div>
      <div class="movesWrap">
        <div class="scroll tall"><table id="moves">
          <thead><tr><th>#</th><th>blancs</th><th>noirs</th></tr></thead>
          <tbody>{Array.from({ length: Math.ceil(hist.length / 2) }, (_, r) =>
            <tr class={ply > 0 && Math.floor(i / 2) === r ? 'sel' : ''}><td class="muted">{r + 1}</td>{cell(2 * r)}{cell(2 * r + 1)}</tr>)}</tbody>
        </table></div>
      </div>
      <div id="plyInfo" class="plyInfo">
        {p ? <>
          <div class="ply-head">
            <b>{head(p)}</b>
            <span class={'pill t-' + p.tag}>{M.TAGS[p.tag].sym && M.TAGS[p.tag].sym + ' '}{M.TAGS[p.tag].label}</span>
            {p.evBest !== undefined
              ? <span class="muted">meilleur coup {fmtScore(p.evBest)}, coup joué {fmtScore(p.evPlayed)} · profondeur {p.depth}{p.secs != null && ' · ' + p.secs + ' s'}</span>
              : <span class="muted">éval {fmtCp(p.cpBefore)} → {fmtCp(p.cpAfter)}{p.secs != null && ' · ' + p.secs + ' s'}</span>}
          </div>
          {/* « meilleur » couvre aussi un coup à moins de 2 points du premier choix du moteur */}
          {p.best && p.tag === 'meilleur' && <p class="tip muted">Équivalent au premier choix du moteur ({p.best}).</p>}
          {p.best && p.tag !== 'meilleur' && <p class="tip">À jouer : <b class="t-meilleur">{p.best}</b>
            {p.replySan && <span class="muted"> — après ton coup, sa meilleure réponse est {p.replySan}</span>}</p>}
          {expl && expl.facts.length > 0 && <div id="explain" class="motif">
            {motif && <b class={'t-' + p.tag}>{motif.label}</b>}
            <ul class="facts">{expl.facts.map(f =>
              <li><span class={'cert c-' + f.certainty} title={CERTAINTY[f.certainty].help}>{CERTAINTY[f.certainty].label}</span>{f.text}</li>)}</ul>
            {motif && p.color === game.color && <p><span class="lbl ok">Piste de travail</span>{motif.how}</p>}
          </div>}
          {!expl && (motif || ['imprecision', 'erreur', 'gaffe'].includes(p.tag)) && <div id="explain" class="motif">
            {motif && <b class={'t-' + p.tag}>{motif.label} <span class="muted">(détection approximative de l'ancienne version)</span></b>}
            <p class="muted">Explication détaillée indisponible : cette analyse vient de l'ancien moteur, qui ne conservait pas les variantes.</p>
          </div>}
        </> : move ? <><b>{move.san}</b> <span class="muted">(partie non analysée)</span></>
          : <span class="muted">Position de départ.</span>}
      </div>
    </div>

    <div class="cols">
      <div>
        <h3>Bilan de la partie</h3>
        {review && <EvalGraph curve={review.curve} at={ply} marks={review.moments.map(m => ({ n: m.n, tag: m.tag }))} onPick={goTo} />}
        {analysis && !review && analysis.engineName === undefined && <p class="muted">Graphique et résumé indisponibles pour une analyse de l'ancien moteur : ré-analyse la partie.</p>}
        {s ? <>
          <div id="gameCards" class="cards">
            <Card value={s.accuracy.toFixed(1) + ' %'} label="précision" />
            <Card value={s.acpl} label="cp perdus / coup" />
            <Card value={<span class="t-gaffe">{s.counts.gaffe}</span>} label="gaffes" />
            <Card value={<span class="t-erreur">{s.counts.erreur}</span>} label="erreurs" />
            <Card value={<span class="t-imprecision">{s.counts.imprecision}</span>} label="imprécisions" />
            <Card value={<span class="t-meilleur">{s.counts.meilleur}</span>} label="meilleurs coups" />
          </div>
          <div class="scroll"><table id="phases">
            <thead><tr><th>Phase</th><th class="num">coups</th><th class="num">cp perdus/coup</th><th class="num">fautes</th></tr></thead>
            <tbody>{Object.entries(s.phases).map(([k, ph]) => <tr><td>{k}</td><td class="num">{ph.n}</td><td class="num">{ph.acpl}</td><td class="num">{ph.bad}</td></tr>)}</tbody>
          </table></div>
          {review && <>
          <h4>Résumé en cinq questions</h4>
          <dl id="questions" class="questions">
            {review.questions.map(x => <>
              <dt>{x.q}</dt>
              <dd>{x.a}{x.ply !== null && <> <button type="button" class="linkish" onClick={() => goTo(x.ply! + 1)}>voir le coup</button></>}</dd>
            </>)}
          </dl>
          <h4>Moments décisifs</h4>
          <ol id="moments" class="moments">
            {review.moments.map(m => <li><button type="button" class="linkish" onClick={() => goTo(m.n + 1)}>{m.moveNo}{m.color === 'w' ? '.' : '...'}{m.san}</button>
              {' '}<span class={'t-' + m.tag}>{M.TAGS[m.tag].label.toLowerCase()}</span> ({m.color === game.color ? 'toi' : 'adversaire'}, {Math.round(m.wpLoss)} points de chances de gain)</li>)}
            {!review.moments.length && <li class="muted">Aucune erreur ni gaffe, d'un côté comme de l'autre.</li>}
          </ol>
          </>}
        </> : <p id="gameCards" class="muted">Pas encore analysée par le moteur.</p>}
      </div>
      {s && <div>
        <h3>Ce qu'il faut corriger</h3>
        <AdviceList id="gameAdvice" list={M.advice(s, { outcome: game.outcome })} />
        <h3>Les coups les plus coûteux</h3>
        <ol id="worst" class="worst">
          {s.worst.map(w => <li onClick={() => goTo(w.n + 1)}>
            {head(w)} <span class={'t-' + w.tag}>{M.TAGS[w.tag].sym}</span> {fmtCp(w.cpBefore)} → {fmtCp(w.cpAfter)}
            {w.best && <> · à jouer : <b>{w.best}</b></>}
          </li>)}
          {!s.worst.length && <li class="muted">Aucune faute notable.</li>}
        </ol>
      </div>}
    </div>
  </section>;
}

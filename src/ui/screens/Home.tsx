// Accueil : faire entrer des parties (chess.com ou fichiers PGN) et voir où on en est.
import { useEffect, useState } from 'preact/hooks';
import { getSetting, putGames, setSetting } from '../../data/db';
import type { StoredProfile } from '../../services/chesscom';
import { syncPlayer } from '../../services/chesscom';
import { importPgn, type ImportError, type Pov } from '../../services/pgn';
import { Empty, frDate, plural } from '../components';
import { bump, dbReady, fail, say, useData, useLibrary } from '../store';

const CLASSES: [string, string][] = [['chess_bullet', 'bullet'], ['chess_blitz', 'blitz'], ['chess_rapid', 'rapide'], ['chess_daily', 'corresp.']];

export function Home() {
  const lib = useLibrary();
  const player = lib?.player ?? null;
  const stored = useData(async db => (player ? await getSetting<StoredProfile>(db, 'profile:' + player) : undefined) ?? null, [player]);
  const [user, setUser] = useState('');
  const [months, setMonths] = useState('3');
  const [busy, setBusy] = useState(false);
  const [povKind, setPovKind] = useState('name');
  const [name, setName] = useState('');
  const [report, setReport] = useState<{ added: number; duplicates: number; errors: ImportError[] } | null>(null);

  // le pseudo mémorisé préremplit le formulaire une fois la base lue
  useEffect(() => { if (player && !user) setUser(player); }, [player]);

  async function sync(e: Event) {
    e.preventDefault();
    if (!user.trim() || busy) return;
    setBusy(true);
    say('Recherche du compte…');
    try {
      const r = await syncPlayer(await dbReady, user, +months, { onProgress: (i, n) => say('Téléchargement ' + i + '/' + n + '…') });
      bump();
      say(plural(r.total, 'partie enregistrée', 'parties enregistrées') + ', dont ' + plural(r.added, 'nouvelle') + '.');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function importFiles(e: Event) {
    const input = e.target as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';        // permet de réimporter le même fichier
    if (!files.length) return;
    const names = name.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    if (povKind === 'name' && !names.length) return say('Indique ton nom tel qu\'il apparaît dans le PGN, ou choisis une couleur fixe.', true);
    try {
      const db = await dbReady;
      // sans compte chess.com, le premier nom saisi devient le joueur étudié
      const owner = player ?? names[0] ?? 'moi';
      const pov: Pov = povKind === 'name' ? { names } : { color: povKind as 'w' | 'b' };
      const text = (await Promise.all(files.map(f => f.text()))).join('\n\n');
      const r = importPgn(text, pov, owner);
      const put = await putGames(db, r.games, false);
      if (!player) await setSetting(db, 'player', owner);
      bump();
      setReport({ added: put.added, duplicates: put.duplicates + r.duplicates, errors: r.errors });
      say('Import terminé.');
    } catch (err) {
      fail(err);
    }
  }

  const analyzed = lib ? new Set(lib.analyses.map(a => a.gameId)) : new Set<string>();
  const nAnalyzed = lib ? lib.games.filter(g => analyzed.has(g.id)).length : 0;

  return <>
    <section>
      <h2>Mes parties chess.com</h2>
      <form id="load" onSubmit={sync}>
        <input id="user" placeholder="pseudo chess.com" autocomplete="off" required aria-label="Pseudo chess.com"
          value={user} onInput={e => setUser(e.currentTarget.value)} />
        <select id="months" title="Période à synchroniser" aria-label="Période à synchroniser" value={months} onChange={e => setMonths(e.currentTarget.value)}>
          <option value="1">1 mois</option>
          <option value="3">3 mois</option>
          <option value="6">6 mois</option>
          <option value="12">12 mois</option>
          <option value="999">tout</option>
        </select>
        <button type="submit" class="primary" disabled={busy}>Charger mes parties</button>
      </form>
      <div id="profile" class="profile">
        {stored && <>
          {stored.profile.name && <b>{stored.profile.name}</b>}
          <span>@{stored.profile.username}</span>
          {CLASSES.map(([k, lab]) => stored.stats[k]?.last?.rating && <span>{lab} <b>{stored.stats[k]!.last!.rating}</b></span>)}
          <span class="muted">mis à jour le {frDate(stored.at)}</span>
        </>}
      </div>
    </section>

    <section>
      <h2>Importer des parties PGN</h2>
      <div class="row">
        <label>Point de vue
          <select id="pgnPov" value={povKind} onChange={e => setPovKind(e.currentTarget.value)}>
            <option value="name">mon nom dans le PGN</option>
            <option value="w">toujours les blancs</option>
            <option value="b">toujours les noirs</option>
          </select>
        </label>
        {povKind === 'name' && <input id="pgnName" placeholder="ton nom (plusieurs : séparés par une virgule)" autocomplete="off"
          aria-label="Ton nom dans les fichiers PGN" value={name} onInput={e => setName(e.currentTarget.value)} />}
        <label class="file">Choisir des fichiers
          <input id="pgnFile" type="file" accept=".pgn,text/plain" multiple onChange={importFiles} />
        </label>
      </div>
      <div id="importReport" aria-live="polite">
        {report && <>
          <p>{plural(report.added, 'partie importée', 'parties importées')}, {report.duplicates} déjà présentes, {plural(report.errors.length, 'refusée')}.</p>
          {report.errors.length > 0 && <ul class="errors">
            {report.errors.slice(0, 20).map(er => <li>partie n° {er.index} ({er.label}) : {er.reason}</li>)}
            {report.errors.length > 20 && <li>… et {report.errors.length - 20} autres</li>}
          </ul>}
        </>}
      </div>
    </section>

    <section>
      <h2>Où j'en suis</h2>
      {lib && !lib.games.length
        ? <Empty id="empty">Aucune partie enregistrée pour l'instant. Entre ton pseudo chess.com ci-dessus, ou importe un fichier PGN : tes parties seront conservées sur cet appareil.</Empty>
        : lib && <p id="summary">
          {plural(lib.games.length, 'partie enregistrée', 'parties enregistrées')} pour <b>{lib.player}</b>, dont {plural(nAnalyzed, 'analysée')}.{' '}
          <a href="#/stats">Voir les statistiques</a> · <a href="#/parties">Voir et analyser les parties</a>
        </p>}
    </section>
  </>;
}

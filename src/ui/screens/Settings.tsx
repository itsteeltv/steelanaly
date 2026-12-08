// Paramètres : état des données, sauvegarde et restauration, reprise des anciennes analyses.
import { useState } from 'preact/hooks';
import { exportBackup, importBackup } from '../../data/backup';
import { countAll, getAnalyses } from '../../data/db';
import { migrateLegacy, readLegacy } from '../../data/legacy';
import { Loading, downloadJson, plural } from '../components';
import { bump, dbReady, fail, say, useData } from '../store';

export function Settings() {
  const counts = useData(async db => ({ ...(await countAll(db)), legacy: (await getAnalyses(db)).filter(a => a.legacy).length }));
  const [found] = useState(() => readLegacy(localStorage));
  const [report, setReport] = useState<string[]>([]);
  const nFound = Object.keys(found).filter(k => k !== 'sfa:user').length;

  /** Lit le fichier choisi, puis vide le champ pour permettre de rechoisir le même. */
  const fileJson = async (e: Event): Promise<unknown> => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return undefined;
    try {
      return JSON.parse(await file.text());
    } catch {
      throw new Error('fichier illisible : ce n\'est ni une sauvegarde ni un export valide (JSON attendu)');
    }
  };

  async function migrate(entries: Record<string, string>) {
    try {
      const r = await migrateLegacy(await dbReady, entries);
      bump();
      setReport([
        plural(r.migrated, 'analyse reprise', 'analyses reprises') + ' sur ' + r.found + ' — relecture ' + (r.verified ? 'vérifiée.' : 'EN ÉCHEC.'),
        ...r.errors.map(er => 'Ignorée : ' + er.key + ' (' + er.reason + ')'),
        'Les données d\'origine n\'ont été ni modifiées ni supprimées.',
      ]);
      if (r.verified) say('Reprise des anciennes analyses terminée.');
      else say('La relecture ne correspond pas à l\'original : les données d\'origine sont intactes, rien n\'est perdu.', true);
    } catch (e) {
      fail(e);
    }
  }

  async function migrateFile(e: Event) {
    try {
      const data = await fileJson(e) as { format?: string; entries?: Record<string, string> } | undefined;
      if (!data) return;
      if (data.format !== 'sfa-localstorage' || !data.entries || Object.values(data.entries).some(v => typeof v !== 'string'))
        throw new Error('ce fichier n\'est pas un export des anciennes analyses');
      await migrate(data.entries);
    } catch (err) {
      fail(err);
    }
  }

  async function save() {
    try {
      downloadJson('coach-echecs-sauvegarde-' + new Date().toISOString().slice(0, 10) + '.json', await exportBackup(await dbReady));
      say('Sauvegarde téléchargée.');
    } catch (e) {
      fail(e);
    }
  }

  async function restore(e: Event) {
    try {
      const data = await fileJson(e);
      if (data === undefined) return;
      const r = await importBackup(await dbReady, data);
      bump();
      setReport([
        plural(r.games.added, 'partie ajoutée', 'parties ajoutées') + ', ' + r.games.existing + ' déjà présentes ; ' +
        plural(r.analyses.added, 'analyse ajoutée', 'analyses ajoutées') + ', ' + r.analyses.existing + ' déjà présentes.',
        'Rien de ce qui existait n\'a été écrasé.',
      ]);
      say('Restauration terminée.');
    } catch (err) {
      fail(err);
    }
  }

  return <>
    <section>
      <h2>Mes données</h2>
      {counts ? <p id="dataCounts">{plural(counts.games, 'partie')} · {plural(counts.analyses, 'analyse')}
        {counts.legacy > 0 && <> (dont {counts.legacy} reprises de l'ancienne application)</>}</p> : <Loading />}
      <p class="note">Tout est conservé dans ce navigateur, sur cet appareil, à l'adresse <code>{location.origin}</code>. Rien n'est envoyé ailleurs. Vider les données du navigateur les efface : fais une sauvegarde régulièrement.</p>
    </section>

    <section>
      <h2>Sauvegarde</h2>
      <div class="row">
        <button id="exportBackup" type="button" class="primary" onClick={save}>Télécharger une sauvegarde</button>
        <label class="file">Restaurer une sauvegarde
          <input id="importBackupFile" type="file" accept=".json,application/json" onChange={restore} />
        </label>
      </div>
      <p class="note">La restauration ajoute ce qui manque et n'écrase jamais une partie ou une analyse déjà présente.</p>
    </section>

    <section>
      <h2>Analyses de l'ancienne application</h2>
      <p id="legacyInfo">{nFound > 0
        ? plural(nFound, 'analyse trouvée', 'analyses trouvées') + ' à cette adresse.'
        : 'Aucune ancienne analyse à cette adresse.'}</p>
      <div class="row">
        {nFound > 0 && <button id="migrateLegacy" type="button" class="primary" onClick={() => migrate(found)}>Reprendre ces analyses</button>}
        <label class="file">Reprendre depuis un fichier d'export
          <input id="legacyFile" type="file" accept=".json,application/json" onChange={migrateFile} />
        </label>
      </div>
      <p class="note">
        Les anciennes analyses sont liées à l'adresse depuis laquelle tu ouvrais l'application. Si ce n'était pas celle-ci,
        ouvre <code>export-analyses.html</code> depuis ton ancienne adresse (dossier <code>public</code> du projet), télécharge le fichier,
        puis choisis-le ici. Ces analyses viennent de l'ancien moteur : elles restent consultables et seront à refaire quand le moteur sera remplacé.
      </p>
    </section>

    <ul id="settingsReport" class="report" aria-live="polite">{report.map(line => <li>{line}</li>)}</ul>
  </>;
}

// Test de bout en bout : lance l'application (Vite) et un Chrome headless piloté par le
// protocole DevTools, sans dépendance supplémentaire. Demande un accès à api.chess.com.
//   npm run test:e2e            (compte public par défaut)
//   E2E_USER=pseudo npm run test:e2e
//   CHROME_PATH=... pour un navigateur installé ailleurs
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';

const USER = process.env.E2E_USER || 'magnuscarlsen';
const PORT = 9333;
const SHOTS = join(process.cwd(), 'tests', 'e2e', 'captures');
const CHROME = [process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(p => p && existsSync(p));
if (!CHROME) { console.error('Aucun Chrome ou Edge trouvé : définir CHROME_PATH.'); process.exit(2); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
const server = await createServer({ server: { port: 5199, strictPort: false }, logLevel: 'error' });
await server.listen();
const APP = server.resolvedUrls.local[0];

const profile = mkdtempSync(join(tmpdir(), 'coach-e2e-'));
// Cloudflare refuse le User-Agent « HeadlessChrome » : on se déclare comme client de test.
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile,
  '--user-agent=chess-app-e2e-test/0.1', '--no-first-run', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });

async function cleanup() {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
  else chrome.kill();
  await server.close();
  await sleep(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* profil encore verrouillé : dossier temporaire */ }
}

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail }); console.log((ok ? '  ok   ' : '  ÉCHEC ') + name + (ok || !detail ? '' : ' — ' + JSON.stringify(detail))); };

try {
  let targets;
  for (let i = 0; i < 60 && !targets; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch { await sleep(250); } }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => (ws.onopen = r));
  let id = 0; const pending = new Map(); const errors = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push('exception : ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console : ' + m.params.args.map(a => a.value ?? a.description).join(' '));
  };
  const cdp = (method, params = {}) => new Promise(res => { pending.set(++id, res); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async expression => {
    const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error('dans la page : ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
    return r.result?.result?.value;
  };
  const waitFor = (cond, ms = 15000) => ev(`new Promise(res => { const t0 = performance.now(); (function p() { let ok = false; try { ok = !!(${cond}); } catch (_) {}
    if (ok) return res(true); if (performance.now() - t0 > ${ms}) return res(false); setTimeout(p, 80); })(); })`);
  const go = async hash => { await ev(`location.hash = ${JSON.stringify(hash)}`); await sleep(250); };
  const reload = async () => { await cdp('Page.reload'); await waitFor(`document.querySelector('nav a')`); await sleep(300); };
  const txt = sel => `(document.querySelector('${sel}')?.textContent ?? '').trim()`;
  const count = sel => `document.querySelectorAll('${sel}').length`;
  const setVal = (sel, v) => ev(`(() => { const e = document.querySelector('${sel}'); e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  const click = sel => ev(`document.querySelector('${sel}').click()`);
  const setFile = (sel, name, content) => ev(`(() => { const dt = new DataTransfer(); dt.items.add(new File([${JSON.stringify(content)}], ${JSON.stringify(name)}));
    const e = document.querySelector('${sel}'); e.files = dt.files; e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  const shot = async name => { mkdirSync(SHOTS, { recursive: true });
    const r = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); writeFileSync(join(SHOTS, name + '.png'), Buffer.from(r.result.data, 'base64')); };
  const statusDone = re => waitFor(`${re}.test(${txt('#status')}) || document.querySelector('#status').classList.contains('err')`, 400000);

  await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable'); await cdp('Network.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: APP });
  await waitFor(`document.querySelector('nav a')`);

  console.log('\nBase vide');
  check('la navigation propose les écrans existants', await ev(count('nav a')) === 4, await ev(count('nav a')));
  await waitFor(`document.querySelector('#empty')`, 5000); // la base s'ouvre de façon asynchrone
  check('l\'accueil explique quoi faire quand il n\'y a aucune partie', /Aucune partie/.test(await ev(txt('#empty'))));
  for (const r of ['/stats', '/parties', '/parametres']) { await go(r); check('écran ' + r + ' sans donnée : état vide, pas d\'erreur', await ev(`document.querySelector('main').textContent.length > 20`)); }
  await go('/inconnu');
  check('une adresse inconnue affiche un message et un retour à l\'accueil', /introuvable/i.test(await ev(`document.querySelector('main').textContent`)));

  console.log('\nSynchronisation chess.com');
  await go('/');
  await shot('00-accueil-vide');
  await setVal('#user', 'zz_compte_inexistant_9f3k2q'); await ev(`document.querySelector('#load').requestSubmit()`);
  await waitFor(`document.querySelector('#status').classList.contains('err')`, 20000);
  check('pseudo inexistant : message d\'erreur clair', /introuvable/.test(await ev(txt('#status'))), await ev(txt('#status')));
  errors.length = 0; // les 404 de ce pseudo sont voulus

  await setVal('#user', USER); await setVal('#months', '1'); await ev(`document.querySelector('#load').requestSubmit()`);
  await statusDone('/parties enregistrées/');
  const synced = await ev(txt('#status'));
  check('les parties sont téléchargées et enregistrées', /^\d+ parties enregistrées/.test(synced), synced);
  await waitFor(`${txt('#profile')}.length > 0`, 5000); // relu en base après la synchronisation
  check('le profil est affiché', (await ev(txt('#profile'))).toLowerCase().includes(USER), await ev(txt('#profile')));

  console.log('\nPersistance');
  await cdp('Network.setBlockedURLs', { urls: ['*api.chess.com*'] });
  await reload();
  await go('/parties');
  await waitFor(count('#games tbody tr') + ' > 0');
  const nGames = await ev(count('#games tbody tr'));
  check('après rechargement et sans accès à chess.com, les parties sont toujours là', nGames > 0, nGames);
  await go('/');
  await waitFor(`${txt('#profile')}.length > 0 && document.querySelector('#user').value !== ''`, 5000);
  check('le pseudo et le profil sont mémorisés', await ev(`document.querySelector('#user').value`) === USER && (await ev(txt('#profile'))).length > 0);
  await ev(`document.querySelector('#load').requestSubmit()`);
  await waitFor(`document.querySelector('#status').classList.contains('err')`, 20000);
  check('hors ligne, la synchronisation échoue avec un message compréhensible', /injoignable/.test(await ev(txt('#status'))), await ev(txt('#status')));
  await cdp('Network.setBlockedURLs', { urls: [] });
  errors.length = 0; // les requêtes bloquées ci-dessus sont voulues

  console.log('\nStatistiques');
  await go('/stats');
  await waitFor(count('#cards .card') + ' >= 5');
  check('cartes de synthèse', await ev(count('#cards .card')) >= 5);
  check('le nombre de parties annoncé est celui de la liste', (await ev(txt('#reportCount'))).includes(nGames + ' parties'), await ev(txt('#reportCount')));
  check('tableaux ouvertures et causes remplis', await ev(count('#openings tbody tr')) > 0 && await ev(count('#reasons tbody tr')) > 0);
  check('au moins un conseil', await ev(count('#globalAdvice > li')) > 0);
  await shot('01-statistiques');

  console.log('\nListe et filtres');
  await go('/parties');
  await waitFor(count('#games tbody tr') + ' > 0');
  await setVal('#fRes', 'l'); const losses = await ev(count('#games tbody tr'));
  await setVal('#fRes', ''); await setVal('#fColor', 'w'); const whites = await ev(count('#games tbody tr'));
  await setVal('#fColor', ''); await setVal('#fOpening', 'zzzz-introuvable'); const none = await ev(count('#games tbody tr'));
  const noneTxt = await ev(`document.querySelector('#gamesSec').textContent`);
  await setVal('#fOpening', '');
  check('les filtres réduisent la liste', losses < nGames && whites < nGames && whites > 0, { losses, whites, nGames });
  check('un filtre sans résultat affiche un état vide', none === 0 && /Aucune partie/.test(noneTxt), noneTxt.slice(0, 200));
  check('le compteur reflète ce qui est affiché', (await ev(txt('#gamesCount'))).includes(String(nGames)), await ev(txt('#gamesCount')));

  console.log('\nAnalyse moteur');
  // Le moteur est servi par l'application : l'analyse ne doit dépendre d'aucun serveur extérieur.
  await cdp('Network.setBlockedURLs', { urls: ['*api.chess.com*', '*cdn.jsdelivr.net*'] });
  await setVal('#profile', 'rapide'); await setVal('#batchN', '1'); await click('#runBatch');
  // Le message d'état garde le style « erreur » de la synchronisation hors ligne ci-dessus tant que
  // l'analyse n'a pas affiché son premier message : sans cette attente, `statusDone` conclut trop tôt.
  await waitFor(`!document.querySelector('#status').classList.contains('err')`, 10000);
  await statusDone('/^Analyse terminée/');
  check('une partie est analysée, sans chess.com ni CDN', /^Analyse terminée/.test(await ev(txt('#status'))), await ev(txt('#status')));
  await cdp('Network.setBlockedURLs', { urls: [] });
  await waitFor(`!document.querySelector('#pooled').hidden`);
  check('la synthèse des parties analysées apparaît', /1 partie/.test(await ev(txt('#pooledCount'))), await ev(txt('#pooledCount')));
  check('la précision du moteur est dans la liste', /\d %/.test(await ev(`document.querySelector('#games tbody tr').children[6].textContent`)));
  await click('#runBatch'); await sleep(400);
  check('une partie déjà analysée n\'est pas recalculée', /déjà analysées/.test(await ev(txt('#status'))), await ev(txt('#status')));
  await reload(); await go('/parties'); await waitFor(`document.querySelector('#pooled') && !document.querySelector('#pooled').hidden`);
  check('l\'analyse survit au rechargement', /1 partie/.test(await ev(txt('#pooledCount'))));

  console.log('\nVue d\'une partie');
  await click('#games a[data-open]');
  await waitFor(count('#moves td.san') + ' > 0');
  const plies = await ev(count('#moves td.san'));
  check('l\'échiquier et la liste des coups sont affichés', await ev(count('#board .sq')) === 64 && plies > 0, plies);
  check('le bilan de la partie est rempli', await ev(count('#gameCards .card')) === 6 && await ev(count('#phases tbody tr')) === 3);
  const info = await ev(txt('#engineInfo'));
  check('l\'analyse indique le moteur, le profil et la profondeur atteinte', /Stockfish 19/.test(info) && /rapide/.test(info) && /atteinte/.test(info), info);
  await click('#first'); const start = await ev(txt('#plyInfo'));
  await click('#next'); const afterNext = await ev(txt('#plyInfo'));
  await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))`); await sleep(100);
  const afterKey = await ev(txt('#plyInfo'));
  check('navigation par boutons et par flèches du clavier', /départ/.test(start) && afterNext !== start && afterKey !== afterNext, { start, afterNext, afterKey });
  check('le coup joué est surligné', await ev(count('#board .played')) === 2);
  const corner = await ev(`document.querySelector('#board .sq').dataset.sq`); await click('#flip');
  check('l\'échiquier se retourne', await ev(`document.querySelector('#board .sq').dataset.sq`) !== corner);
  await ev(`document.querySelector('#moves td.san:nth-of-type(2)').click()`); await sleep(100);
  check('un clic sur un coup y amène', await ev(count('#moves tr.sel')) === 1);
  await shot('02-partie');

  console.log('\nInterruption');
  await go('/parties'); await waitFor(count('#games tbody tr') + ' > 0');
  await setVal('#batchN', '5'); await click('#runBatch'); await sleep(4000);
  check('pendant l\'analyse, la progression est affichée et le bouton bloqué', await ev(`document.querySelector('#runBatch').disabled`) && /coup \d+\/\d+/.test(await ev(txt('#progTxt'))), await ev(txt('#progTxt')));
  await go('/stats'); await sleep(300); await go('/parties');
  check('changer d\'écran n\'interrompt pas l\'analyse', await ev(`document.querySelector('#runBatch').disabled`));
  await click('#stopBatch'); await waitFor(`!document.querySelector('#runBatch').disabled`, 30000);
  check('l\'analyse s\'arrête à la demande', /interrompue/.test(await ev(txt('#status'))), await ev(txt('#status')));
  await reload(); await go('/parties'); await waitFor(count('#games tbody tr') + ' > 0');
  await setVal('#profile', 'rapide'); await setVal('#batchN', '5'); await click('#runBatch');
  await statusDone('/^Analyse terminée/');
  const resumed = await ev(txt('#status'));
  check('relancée après rechargement, l\'analyse reprend les demi-coups déjà calculés', /\d+ demi-coups repris/.test(resumed), resumed);

  console.log('\nImport PGN');
  const head = h => Object.entries(h).map(([k, v]) => `[${k} "${v}"]`).join('\n');
  const pgn = [
    head({ Event: 'Test', Date: '2026.11.02', White: 'Alice', Black: 'Bob', Result: '1-0', TimeControl: '600' }) + '\n\n1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0',
    head({ Event: 'Test', Date: '2026.11.03', White: 'Bob', Black: 'Alice', Result: '1-0' }) + '\n\n1. e4 e5 2. Ke3 1-0',
    head({ Event: 'Test', Date: '2026.11.04', White: 'Carol', Black: 'Alice', Result: '0-1' }) + '\n\n1. f3 e5 2. g4 Qh4# 0-1',
  ].join('\n\n');
  await go('/');
  await setVal('#pgnName', 'Alice'); await setFile('#pgnFile', 'test.pgn', pgn);
  await waitFor(`${txt('#importReport')}.length > 0`);
  const rep1 = await ev(txt('#importReport'));
  check('deux parties valides importées, la partie illégale refusée avec sa raison', /2 parties? importées?/.test(rep1) && /1 refusée/.test(rep1) && /Bob — Alice/.test(rep1), rep1);
  await setFile('#pgnFile', 'test.pgn', pgn); await waitFor(`/2 déjà présentes/.test(${txt('#importReport')})`);
  const rep2 = await ev(txt('#importReport'));
  check('un second import ne crée aucun doublon', /0 parties? importées?/.test(rep2) && /2 déjà présentes/.test(rep2), rep2);
  await go('/parties'); await waitFor(count('#games tbody tr') + ' > 0');
  check('les parties importées sont dans la liste', await ev(count('#games tbody tr')) === nGames + 2, await ev(count('#games tbody tr')));

  console.log('\nExplication d\'un coup');
  // Le mat du berger importé ci-dessus : Alice contre Bob, le 2 novembre 2026.
  await ev(`[...document.querySelectorAll('#games tbody tr')].find(r => /Bob/.test(r.textContent) && /02\\/11\\/2026/.test(r.textContent)).querySelector('a[data-open]').click()`);
  await waitFor(count('#moves td.san') + ' === 7');
  await click('#analyzeThis');
  await waitFor(`!document.querySelector('#analyzeThis')`, 120000);   // le bouton disparaît quand l'analyse est à jour
  await ev(`document.querySelector('#moves td.san[data-ply="6"]').click()`); await sleep(150);
  const ex = await ev(txt('#explain'));
  check('la gaffe 3...Nf6 est expliquée : mat en 1 démontré, niveau « certain » affiché', /Certain/.test(ex) && /matent en 1/.test(ex) && /Qxf7#/.test(ex), ex);
  check('le motif « Mat forcé permis » est nommé', /Mat forcé permis/.test(ex), ex);
  check('la légende des niveaux de certitude est affichée', /Probable/.test(await ev(`document.querySelector('.game').textContent`)));
  await shot('05-explication');

  console.log('\nBilan : graphique, cinq questions, moments décisifs');
  check('le graphique d\'évaluation est affiché', await ev(count('#evalGraph polygon')) === 1);
  check('le résumé pose cinq questions', await ev(count('#questions dt')) === 5, await ev(txt('#questions')));
  const q1 = await ev(`document.querySelector('#questions dd').textContent`);
  check('la partie a basculé sur 3...Nf6', /3\.\.\.Nf6/.test(q1), q1);
  await click('#first');
  await ev(`document.querySelector('#questions dd button').click()`); await sleep(150);
  check('« voir le coup » amène au coup de la bascule', /Nf6/.test(await ev(txt('#plyInfo .ply-head'))), await ev(txt('#plyInfo .ply-head')));
  check('les moments décisifs contiennent la gaffe', /Nf6/.test(await ev(txt('#moments'))), await ev(txt('#moments')));
  await click('#first');
  await ev(`(() => { const s = document.querySelector('#evalGraph'), r = s.getBoundingClientRect(); s.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.right - 1, clientY: r.top + 5 })); })()`); await sleep(150);
  check('un clic sur le graphique amène à la position', /Qxf7#/.test(await ev(txt('#plyInfo .ply-head'))), await ev(txt('#plyInfo .ply-head')));

  console.log('\nProfil Expert et mise à jour par lot');
  const gameHash = await ev('location.hash');
  await go('/parties'); await waitFor(count('#games tbody tr') + ' > 0');
  await setVal('#profile', 'standard'); await sleep(200);
  check('les analyses moins profondes que le profil sont proposées à la mise à jour', /Mettre à jour les \d+ analyses? pas à jour/.test(await ev(txt('#updateBatch'))), await ev(txt('#updateBatch')));
  await setVal('#profile', 'expert'); await sleep(200);
  check('le profil Expert est proposé, avec sa durée annoncée', /moteur Stockfish 19 complet/.test(await ev(txt('#expertNote'))));
  const wasm = await ev(`fetch('/engine/stockfish-19-single.wasm', { method: 'HEAD' }).then(r => r.ok && +r.headers.get('content-length'))`);
  check('le moteur complet est servi par l\'application', wasm > 90e6, wasm);
  await go(gameHash.slice(1)); await waitFor(`document.querySelector('#analyzeThis')`);
  await click('#analyzeThis');
  await waitFor(`!document.querySelector('#analyzeThis')`, 300000);
  const expertInfo = await ev(txt('#engineInfo'));
  check('une partie analysée au profil Expert, avec le moteur complet, dans le navigateur', /Stockfish 19/.test(expertInfo) && !/Lite/.test(expertInfo) && /expert/.test(expertInfo), expertInfo);

  console.log('\nAnciennes analyses et sauvegarde');
  const legacy = JSON.stringify({ color: 'w', summary: { accuracy: 77.7, moves: 1 }, plies: [{ n: 0, moveNo: 1, color: 'w', san: 'e4', lan: 'e2e4', from: 'e2', to: 'e4', cpBefore: 20, cpAfter: 15, cpLoss: 5, wpLoss: 0.5, tag: 'bon',
    best: null, bestFrom: null, bestTo: null, replySan: 'e5', phase: 'ouverture', secs: 3, threat: null, fenBefore: 'x', fenAfter: 'y' }] });
  await ev(`(() => { localStorage.setItem('sfa:https://www.chess.com/game/live/424242:11', ${JSON.stringify(legacy)}); localStorage.setItem('sfa:user', 'ancienpseudo'); })()`);
  await go('/parametres'); await reload(); await go('/parametres');
  await waitFor(`/1 analyse/.test(${txt('#legacyInfo')})`);
  check('les analyses de l\'ancienne application sont détectées à cette adresse', /1 analyse/.test(await ev(txt('#legacyInfo'))), await ev(txt('#legacyInfo')));
  await waitFor(`document.querySelector('#dataCounts')`, 5000);
  const before = await ev(txt('#dataCounts'));
  await shot('04-parametres');
  await click('#migrateLegacy'); await waitFor(`/vérifiée/.test(${txt('#settingsReport')})`);
  check('la migration reprend l\'analyse et se vérifie', /1 analyse reprise/.test(await ev(txt('#settingsReport'))), await ev(txt('#settingsReport')));
  check('les données d\'origine ne sont pas supprimées', await ev(`localStorage.getItem('sfa:https://www.chess.com/game/live/424242:11') !== null`));
  await waitFor(`${txt('#dataCounts')} !== ${JSON.stringify(before)}`, 5000); // le compteur est relu en base après la migration
  check('le compteur d\'analyses augmente', /reprises/.test(await ev(txt('#dataCounts'))), { before, after: await ev(txt('#dataCounts')) });

  await ev(`(() => { window.__blobs = []; const o = URL.createObjectURL; URL.createObjectURL = b => { window.__blobs.push(b); return o.call(URL, b); }; })()`);
  await click('#exportBackup'); await waitFor(`window.__blobs.length > 0`);
  const backup = JSON.parse(await ev(`window.__blobs.at(-1).text()`));
  check('la sauvegarde contient toutes les parties et analyses', backup.format === 'coach-echecs' && backup.games.length === nGames + 2 && backup.analyses.length >= 2, { games: backup.games.length, analyses: backup.analyses.length });
  await setFile('#importBackupFile', 'sauvegarde.json', JSON.stringify(backup)); await waitFor(`/déjà présentes/.test(${txt('#settingsReport')})`);
  check('restaurer la sauvegarde sur la même base n\'ajoute ni n\'écrase rien', /0 partie/.test(await ev(txt('#settingsReport'))), await ev(txt('#settingsReport')));
  await setFile('#importBackupFile', 'faux.json', '{"foo":1}'); await waitFor(`document.querySelector('#status').classList.contains('err')`);
  check('un fichier qui n\'est pas une sauvegarde est refusé', /sauvegarde/.test(await ev(txt('#status'))), await ev(txt('#status')));

  console.log('\nOutil d\'export autonome');
  await cdp('Page.navigate', { url: APP + 'export-analyses.html' }); await waitFor(`document.querySelector('#count')`);
  check('l\'outil autonome voit les anciennes analyses de cette adresse', /1 analyse/.test(await ev(txt('#count'))), await ev(txt('#count')));
  await cdp('Page.navigate', { url: APP }); await waitFor(`document.querySelector('nav a')`);

  console.log('\nMobile');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  for (const r of ['/', '/stats', '/parties', '/parametres']) { await go(r); await sleep(300);
    check('pas de débordement horizontal sur ' + r, await ev(`document.documentElement.scrollWidth <= innerWidth`), await ev(`document.documentElement.scrollWidth`)); }
  await go('/parties'); await waitFor(count('#games a[data-open]') + ' > 0'); await click('#games a[data-open]'); await waitFor(count('#board .sq') + ' === 64');
  check('l\'échiquier tient dans l\'écran', await ev(`document.querySelector('#board').getBoundingClientRect().width <= innerWidth`));
  await shot('03-partie-mobile');

  check('aucune erreur dans la console', errors.length === 0, errors);
  ws.close();
} catch (e) {
  check('le scénario s\'est déroulé jusqu\'au bout', false, e.message);
} finally {
  await cleanup();
}

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} vérifications réussies`);
process.exit(failed.length ? 1 : 0);

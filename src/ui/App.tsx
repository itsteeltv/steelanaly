// Coquille de l'application : en-tête, navigation, message d'état, écran courant.
import { Empty } from './components';
import { GameView } from './screens/GameView';
import { Games } from './screens/Games';
import { Home } from './screens/Home';
import { Settings } from './screens/Settings';
import { Stats } from './screens/Stats';
import { status, useRoute } from './store';

// Seuls les écrans qui existent sont proposés : pas d'entrée de menu vers une page vide.
const NAV: [string, string][] = [['/', 'Accueil'], ['/stats', 'Statistiques'], ['/parties', 'Parties'], ['/parametres', 'Paramètres']];

function screen(route: string) {
  if (route === '/') return <Home />;
  if (route === '/stats') return <Stats />;
  if (route === '/parties') return <Games />;
  if (route === '/parametres') return <Settings />;
  if (route.startsWith('/partie/')) return <GameView id={route.slice('/partie/'.length)} />;
  return <Empty>Page introuvable. <a href="#/">Retour à l'accueil</a></Empty>;
}

export function App() {
  const route = useRoute();
  const s = status.use();
  const current = route.startsWith('/partie/') ? '/parties' : route;
  return <>
    <header>
      <h1>Analyseur de parties <span>d'échecs</span></h1>
      <nav aria-label="Navigation principale">
        {NAV.map(([href, label]) => <a href={'#' + href} aria-current={current === href ? 'page' : undefined}>{label}</a>)}
      </nav>
      <p id="status" class={'status' + (s.err ? ' err' : '')} role="status">{s.msg}</p>
    </header>
    <main>{screen(route)}</main>
    <footer>
      <p>Parties et analyses conservées sur cet appareil. Données publiques de l'API chess.com (aucun mot de passe nécessaire) ou fichiers PGN.
        Analyse par Stockfish exécuté dans ton navigateur.</p>
    </footer>
  </>;
}

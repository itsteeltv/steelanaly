// Le vrai Stockfish 19 lite (module npm), branché sur l'interface Transport de l'application.
import { createRequire } from 'node:module';
import type { Transport } from '../../src/engine/uci';

const require = createRequire(import.meta.url);
const path = (require('stockfish') as { findEngine(f: string): string }).findEngine('lite-single');

interface NodeEngine { listener: (l: string) => void; processCommand(cmd: string): void; terminate(): void }

export function nodeTransport(): Transport {
  // Le module garde son état dans une fermeture : une instance par chargement, d'où le cache vidé.
  delete require.cache[path];
  const sf = (require(path) as () => NodeEngine)();
  return {
    post: cmd => sf.processCommand(cmd),
    onLine: f => { sf.listener = f; },
    onError: () => {},
    terminate: () => sf.terminate(),
  };
}

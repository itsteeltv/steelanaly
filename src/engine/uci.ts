// Protocole UCI et groupe de moteurs. Aucune dépendance au navigateur : le même code tourne
// dans un Worker (application) et sous Node (tests, avec le vrai moteur).
import type { SearchResult } from '../domain/types';

export type { SearchResult };

/** Canal vers un moteur : un Worker dans le navigateur, le module `stockfish` sous Node. */
export interface Transport {
  post(cmd: string): void;
  onLine(cb: (line: string) => void): void;
  /** Plantage du moteur (Worker en erreur). */
  onError(cb: (err: unknown) => void): void;
  terminate(): void;
}

export interface Limits {
  /** Profondeur visée. */
  depth: number;
  /** Plafond de temps en millisecondes : la recherche s'arrête au premier des deux atteint. */
  movetime: number;
  /** Restreint la recherche à ces coups (UCI). */
  searchmoves?: string[];
}

export class AbortError extends Error {
  constructor() { super('analyse interrompue'); this.name = 'AbortError'; }
}

export class UciEngine {
  /** Nom annoncé par le moteur (`id name`). */
  name = '';
  /** Réseau d'évaluation (valeur par défaut de l'option `EvalFile`). */
  network = '';
  private listeners = new Set<(line: string) => void>();
  private failure: ((err: unknown) => void) | null = null;

  constructor(private t: Transport) {
    t.onLine(line => this.listeners.forEach(f => f(line)));
    t.onError(err => this.failure?.(err));
  }

  /** Attend la première ligne qui vérifie `pred`, en passant les autres à `each`. */
  private until(pred: (line: string) => boolean, each?: (line: string) => void): Promise<string> {
    return new Promise((res, rej) => {
      const f = (line: string) => {
        if (!pred(line)) return each?.(line);
        this.listeners.delete(f);
        this.failure = null;
        res(line);
      };
      this.listeners.add(f);
      this.failure = err => { this.listeners.delete(f); rej(err instanceof Error ? err : new Error('le moteur a planté')); };
    });
  }

  async init(): Promise<void> {
    const done = this.until(l => l === 'uciok', l => {
      const id = /^id name (.+)$/.exec(l);
      if (id) this.name = id[1].trim();
      const net = /^option name EvalFile type string default (\S+)/.exec(l);
      if (net) this.network = net[1];
    });
    this.t.post('uci');
    await done;
    await this.ready();
  }

  async ready(): Promise<void> {
    const done = this.until(l => l === 'readyok');
    this.t.post('isready');
    await done;
  }

  newGame(): Promise<void> {
    this.t.post('ucinewgame');
    return this.ready();
  }

  /** Une recherche. Si `signal` est interrompu, le moteur est arrêté proprement puis `AbortError` est levée. */
  async search(fen: string, lim: Limits, signal?: AbortSignal): Promise<SearchResult> {
    if (signal?.aborted) throw new AbortError();
    let last: SearchResult = { move: null, score: null, depth: 0, pv: [] };
    const stop = () => this.t.post('stop');
    signal?.addEventListener('abort', stop);
    const done = this.until(l => l.startsWith('bestmove'), l => {
      // Les lignes « lowerbound / upperbound » sont des bornes provisoires, pas des évaluations.
      if (!l.startsWith('info ') || !l.includes(' pv ') || / (lower|upper)bound/.test(l)) return;
      if (/ multipv (?!1 )\d+/.test(l)) return;
      const s = / score (cp|mate) (-?\d+)/.exec(l);
      const d = / depth (\d+)/.exec(l);
      if (!s || !d) return;
      const pv = l.slice(l.indexOf(' pv ') + 4).trim().split(/\s+/);
      last = { move: pv[0], score: s[1] === 'cp' ? { cp: +s[2] } : { mate: +s[2] }, depth: +d[1], pv };
    });
    this.t.post('position fen ' + fen);
    this.t.post('go depth ' + lim.depth + ' movetime ' + lim.movetime + (lim.searchmoves?.length ? ' searchmoves ' + lim.searchmoves.join(' ') : ''));
    try {
      const best = (await done).split(/\s+/)[1];
      if (signal?.aborted) throw new AbortError();
      if (best === '(none)') return { move: null, score: last.score, depth: last.depth, pv: [] };
      // `bestmove` fait foi pour le coup ; la variante n'est gardée que si elle commence par lui.
      return last.move === best ? last : { ...last, move: best, pv: [best] };
    } finally {
      signal?.removeEventListener('abort', stop);
    }
  }

  terminate(): void { this.t.terminate(); }
}

export interface RunOptions {
  /** Plus petit = plus urgent. 0 : position affichée, 1 : partie ouverte, 2 : lot en arrière-plan. */
  priority?: number;
  signal?: AbortSignal;
  /** Délai maximal de la tâche ; au-delà, le moteur est remplacé et la tâche relancée une fois. */
  timeoutMs: number;
}

interface Job {
  fn: (e: UciEngine) => Promise<unknown>;
  opt: RunOptions;
  seq: number;
  tries: number;
  res: (v: unknown) => void;
  rej: (e: unknown) => void;
}

/** Plusieurs moteurs en parallèle, une file à priorités, délais et remplacement des moteurs en panne. */
export class EnginePool {
  private idle: UciEngine[] = [];
  private queue: Job[] = [];
  private seq = 0;
  private alive: number;
  private starting: Promise<void>;
  /** Nom et réseau du moteur, connus après le démarrage. */
  name = '';
  network = '';

  constructor(private make: () => Transport, readonly size: number) {
    this.alive = size;
    this.starting = Promise.all(Array.from({ length: size }, () => this.spawn())).then(es => {
      this.idle.push(...es);
      this.name = es[0].name;
      this.network = es[0].network;
    });
  }

  private async spawn(): Promise<UciEngine> {
    const e = new UciEngine(this.make());
    await e.init();
    return e;
  }

  /** Résolue quand tous les moteurs ont démarré ; rejetée si le moteur ne se charge pas. */
  ready(): Promise<void> { return this.starting; }

  run<T>(fn: (e: UciEngine) => Promise<T>, opt: RunOptions): Promise<T> {
    return new Promise<T>((res, rej) => {
      if (opt.signal?.aborted) return rej(new AbortError());
      const job: Job = { fn, opt, seq: this.seq++, tries: 0, res: res as (v: unknown) => void, rej };
      this.queue.push(job);
      opt.signal?.addEventListener('abort', () => {
        const i = this.queue.indexOf(job);
        if (i >= 0) { this.queue.splice(i, 1); rej(new AbortError()); }
      }, { once: true });
      this.starting.then(() => this.pump(), rej);
    });
  }

  private pump(): void {
    while (this.idle.length && this.queue.length) {
      this.queue.sort((a, b) => (a.opt.priority ?? 2) - (b.opt.priority ?? 2) || a.seq - b.seq);
      this.exec(this.idle.pop()!, this.queue.shift()!);
    }
  }

  private async exec(e: UciEngine, job: Job): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, rej) => { timer = setTimeout(() => rej(new Error('délai dépassé')), job.opt.timeoutMs); });
    try {
      job.res(await Promise.race([job.fn(e), timeout]));
      this.idle.push(e);
    } catch (err) {
      if (err instanceof AbortError) {
        this.idle.push(e);
        job.rej(err);
      } else {
        // Moteur planté ou bloqué : on le remplace, et la tâche est relancée une seule fois.
        e.terminate();
        try {
          this.idle.push(await this.spawn());
        } catch (spawnErr) {
          job.rej(spawnErr);
          // Plus aucun moteur : rien ne viderait la file, on la rejette.
          if (--this.alive === 0) this.queue.splice(0).forEach(j => j.rej(spawnErr));
          return;
        }
        if (job.tries++ === 0 && !job.opt.signal?.aborted) this.queue.push(job);
        else job.rej(err);
      }
    } finally {
      clearTimeout(timer);
    }
    this.pump();
  }

  terminate(): void {
    this.idle.forEach(e => e.terminate());
    this.idle = [];
  }
}

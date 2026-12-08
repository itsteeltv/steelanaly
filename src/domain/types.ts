// Modèle de données partagé par tous les modules.

export type Color = 'w' | 'b';
export type Outcome = 'w' | 'l' | 'd';
export type Tag = 'meilleur' | 'bon' | 'imprecision' | 'erreur' | 'gaffe';
export type Phase = 'ouverture' | 'milieu' | 'finale';
export type Motif = 'prise' | 'mat' | 'mat_manque' | 'gain_manque';

export interface Side {
  name: string;
  rating: number | null;
}

export interface Game {
  /** `cc:live/123` pour chess.com, `pgn:<empreinte>` pour un PGN importé. */
  id: string;
  source: 'chesscom' | 'pgn';
  /** Joueur étudié auquel la partie est rattachée (minuscules). */
  player: string;
  color: Color;
  outcome: Outcome;
  /** Code de fin de partie (`checkmated`, `timeout`, `resigned`…), `inconnue` si absent. */
  reason: string;
  white: Side;
  black: Side;
  /** Millisecondes depuis 1970 ; 0 = date inconnue. */
  endTime: number;
  timeClass: string;
  opening: string;
  /** Précision calculée par chess.com, quand elle existe. */
  ccAccuracy: number | null;
  url: string | null;
  pgn: string;
}

/** Un demi-coup analysé. Les centipions sont du point de vue de celui qui joue le coup. */
export interface Ply {
  n: number;
  moveNo: number;
  color: Color;
  san: string;
  lan: string;
  from: string;
  to: string;
  cpBefore: number;
  cpAfter: number;
  cpLoss: number;
  wpLoss: number;
  tag: Tag;
  best: string | null;
  bestFrom: string | null;
  bestTo: string | null;
  replySan: string | null;
  phase: Phase;
  secs: number | null;
  threat: Motif | null;
}

export interface PhaseStat {
  n: number;
  cpLoss: number;
  bad: number;
  acpl: number;
}

export interface Summary {
  moves: number;
  counts: Record<Tag, number>;
  motifs: Record<Motif, number>;
  phases: Record<Phase, PhaseStat>;
  acpl: number;
  avgWpLoss: number;
  accuracy: number;
  fast: number;
  fastBad: number;
  peak: number;
  worst: Ply[];
}

/** Identité d'une analyse : une partie, un moteur, une profondeur. */
export interface AnalysisKey {
  gameId: string;
  engine: string;
  depth: number;
}

/** Fiche légère d'une analyse (sans les coups), lue par les listes et les statistiques. */
export interface Analysis extends AnalysisKey {
  color: Color;
  summary: Summary;
  createdAt: number;
  /** Vrai pour une analyse reprise de l'ancien stockage (moteur d'origine, évaluations biaisées). */
  legacy?: true;
}

export interface Advice {
  t: string;
  why: string;
  how: string;
}

export interface Wld {
  n: number;
  w: number;
  l: number;
  d: number;
}

/** Résultats agrégés d'un ensemble de parties (sans moteur). */
export interface Aggregate extends Wld {
  byColor: Record<Color, Wld>;
  byClass: Record<string, Wld>;
  lossReasons: Record<string, number>;
  winReasons: Record<string, number>;
  openings: Map<string, Wld>;
  accSum: number;
  accN: number;
}

/** Score renvoyé par le moteur, du point de vue du camp au trait. */
export type Score = { cp: number; mate?: undefined } | { mate: number; cp?: undefined };

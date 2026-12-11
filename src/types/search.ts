export interface MusicalEvent {
  pitch: number | null;
  start: number;
  duration: number;
  velocity: number;
}

// name is a display label. The root and pitch classes define the triad.
export interface Chord {
  name: string;
  root: number;
  pitchClasses: number[];
  start: number;
  duration: number;
}

export interface SearchConfig {
  /** Omitted = legacy eighth-note ticks; 8 = thirty-second-note ticks. */
  ticksPerQuarter?: 2 | 8;
  tonic: number;
  scale: "major" | "minor";
  startPitch: number;
  targetPitch: number;
  minPitch: number;
  maxPitch: number;
  bars: number;
  bpm: number;
  allowedDurations: number[];
  progression: Chord[];
  allowRests: boolean;
  maxInterval: number;
  maxRepetitions: number;
  minDistinctPitches: number;
  minDistinctDurations: number;
  weights: { interval: number; harmony: number; repetition: number; rest: number };
}

export type SearchAlgorithm = "astar" | "uniform_cost";
export interface SearchLimits {
  maxExecutionTimeMs: number;
  maxExpandedStates: number;
  maxGeneratedStates: number;
  maxFrontierSize: number;
  maxRegisteredStates: number;
  progressIntervalMs: number;
}
export interface SearchRequest {
  algorithm: SearchAlgorithm;
  config: SearchConfig;
  limits?: Partial<SearchLimits>;
}
export type SearchStatus = "SOLVED" | "NO_SOLUTION" | "TIME_LIMIT" | "STATE_LIMIT" |
  "FRONTIER_LIMIT" | "CANCELLED" | "INVALID_CONFIG" | "ERROR";
export type LimitReason = "time" | "expanded" | "generated" | "registered" | "frontier";
export interface SearchStatistics {
  executionTimeMs: number;
  generatedStates: number;
  expandedStates: number;
  registeredStates: number;
  maxFrontierSize: number;
  discardedDominated: number;
  discardedInvalid: number;
  stalePops: number;
}
export interface CostBreakdown {
  base: number;
  interval: number;
  harmony: number;
  repetition: number;
  rest: number;
  total: number;
}
export interface SolutionValidation {
  allConstraintsSatisfied: boolean;
  totalDuration: number;
  distinctPitches: number;
  distinctDurations: number;
  harmonicCompatibility: number | null;
}
export interface SearchResult {
  ticksPerQuarter: number | null;
  status: SearchStatus;
  algorithm: SearchAlgorithm | null;
  optimal: boolean;
  totalCost: number | null;
  melody: MusicalEvent[] | null;
  costBreakdown: CostBreakdown[] | null;
  statistics: SearchStatistics | null;
  validation: SolutionValidation | null;
  limitReason?: LimitReason;
  errors?: string[];
}
export interface SearchState {
  time: number;
  lastPitch: number | null;
  repetitions: number;
  pitchMask: number;
  durationMask: number;
}
export interface SearchAction { pitch: number | null; duration: number }

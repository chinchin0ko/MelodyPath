import { ticksPerBar, ticksPerQuarter } from "../music/rhythm.js";
import { getScaleNotes } from "../music/model.js";
import type { CostBreakdown, SearchAction, SearchConfig, SearchState } from "../../types/search.js";

/**
 * Factor de escala de la aritmética exacta de costos (H-02, P0-01).
 *
 * Los pesos admitidos son múltiplos de 0.5 (0–100) y el costo de silencio es
 * w·d·2/Q con Q ∈ {2, 8} ticks por negra. Multiplicar por 8 representa
 * exactamente todos los componentes: base 1 → 8; intervalo w·|Δ| → 4·(2w)·|Δ|;
 * armonía w·m → 4·(2w)·m con m ∈ {0, 1, 2}; repetición w → 4·(2w); silencio
 * w·d·2/Q → (2w)·d·8/Q, entero para Q=2 (4·(2w)·d) y para Q=8 ((2w)·d).
 * Es el factor mínimo: con Q=8, w=0.5 y d=1 el silencio cuesta 1/8, que
 * exige ×8. La heurística escala igual: el término de eventos es entero y
 * w·|Δ| → 4·(2w)·|Δ|.
 *
 * Peor caso: ≤128 eventos × 116808 unidades escaladas ≈ 1.5·10^7, muy por
 * debajo de Number.MAX_SAFE_INTEGER (2^53 ≈ 9·10^15); g, f y las
 * prioridades del heap son enteros seguros y las comparaciones exactas.
 * La presentación no cambia: cost() y heuristic() dividen por 8 (exacto,
 * potencia de 2) y totalCost sigue en las unidades de siempre.
 */
export const COST_SCALE = 8;

export const initialState = (): SearchState => ({ time: 0, lastPitch: null, repetitions: 0, pitchMask: 0, durationMask: 0 });
export const stateKey = (s: SearchState): string => [s.time, s.lastPitch, s.repetitions, s.pitchMask, s.durationMask].join(":");
export function popcount(mask: number): number {
  let count = 0;
  while (mask !== 0) { mask &= mask - 1; count++; }
  return count;
}

export function createModel(config: SearchConfig) {
  const pitches = getScaleNotes(config.tonic, config.scale, config.minPitch, config.maxPitch);
  const durations = [...config.allowedDurations].sort((a, b) => a - b);
  const barTicks = ticksPerBar(config);
  const quarterTicks = ticksPerQuarter(config);
  const totalTime = config.bars * barTicks;
  const actions: SearchAction[] = pitches.flatMap(pitch => durations.map(duration => ({ pitch, duration })));
  if (config.allowRests) actions.push(...durations.map(duration => ({ pitch: null, duration })));
  const goal = (s: SearchState): boolean => s.time === totalTime && s.lastPitch === config.targetPitch &&
    s.repetitions > 0 && popcount(s.pitchMask) >= config.minDistinctPitches && popcount(s.durationMask) >= config.minDistinctDurations;
  function valid(s: SearchState, a: SearchAction): boolean {
    if (!durations.includes(a.duration) || s.time + a.duration > totalTime || s.time % barTicks + a.duration > barTicks) return false;
    if (a.pitch === null) return config.allowRests && s.time > 0 && s.time + a.duration < totalTime;
    if (!pitches.includes(a.pitch)) return false;
    if (s.time === 0 && a.pitch !== config.startPitch) return false;
    if (s.time + a.duration === totalTime && a.pitch !== config.targetPitch) return false;
    if (s.lastPitch !== null && Math.abs(a.pitch - s.lastPitch) > config.maxInterval) return false;
    return a.pitch !== s.lastPitch || s.repetitions < config.maxRepetitions;
  }
  function transition(s: SearchState, a: SearchAction): SearchState {
    if (a.pitch === null) return { ...s, time: s.time + a.duration, repetitions: 0 };
    return {
      time: s.time + a.duration,
      lastPitch: a.pitch,
      repetitions: a.pitch === s.lastPitch ? s.repetitions + 1 : 1,
      pitchMask: s.pitchMask | (1 << pitches.indexOf(a.pitch)),
      durationMask: s.durationMask | (1 << durations.indexOf(a.duration)),
    };
  }
  /** Desglose en unidades escaladas (×8): entero exacto dentro del dominio admitido. */
  function costScaled(s: SearchState, a: SearchAction): CostBreakdown {
    const breakdown = { base: COST_SCALE, interval: 0, harmony: 0, repetition: 0, rest: 0, total: 0 };
    if (a.pitch === null) breakdown.rest = config.weights.rest * 2 * a.duration * (COST_SCALE / quarterTicks);
    else {
      breakdown.interval = s.lastPitch === null ? 0 : config.weights.interval * 2 * Math.abs(a.pitch - s.lastPitch) * 4;
      const chord = config.progression[Math.floor(s.time / barTicks)];
      breakdown.harmony = chord.pitchClasses.includes(a.pitch % 12) ? 0 : config.weights.harmony * 2 * (s.time % (quarterTicks * 2) === 0 ? 2 : 1) * 4;
      breakdown.repetition = s.repetitions > 0 && s.lastPitch === a.pitch ? config.weights.repetition * 2 * 4 : 0;
    }
    breakdown.total = breakdown.base + breakdown.interval + breakdown.harmony + breakdown.repetition + breakdown.rest;
    return breakdown;
  }
  /** Desglose en unidades de presentación (las de siempre): cada campo / 8, exacto. */
  function cost(s: SearchState, a: SearchAction): CostBreakdown {
    const scaled = costScaled(s, a);
    return { base: scaled.base / COST_SCALE, interval: scaled.interval / COST_SCALE,
      harmony: scaled.harmony / COST_SCALE, repetition: scaled.repetition / COST_SCALE,
      rest: scaled.rest / COST_SCALE, total: scaled.total / COST_SCALE };
  }
  /** Heurística en unidades escaladas (×8): entero exacto dentro del dominio admitido. */
  function heuristicScaled(s: SearchState): number {
    return COST_SCALE * Math.max(Math.ceil((totalTime - s.time) / Math.max(...durations)),
      config.minDistinctPitches - popcount(s.pitchMask), config.minDistinctDurations - popcount(s.durationMask), 0) +
      config.weights.interval * 2 * Math.abs(config.targetPitch - (s.lastPitch ?? config.startPitch)) * 4;
  }
  /** Heurística en unidades de presentación (las de siempre). */
  function heuristic(s: SearchState): number {
    return heuristicScaled(s) / COST_SCALE;
  }
  return { actions, valid, transition, cost, costScaled, heuristic, heuristicScaled, goal };
}

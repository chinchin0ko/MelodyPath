import { ticksPerBar, ticksPerQuarter } from "../music/rhythm.js";
import { getScaleNotes } from "../music/model.js";
import type { CostBreakdown, SearchAction, SearchConfig, SearchState } from "../../types/search.js";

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
  function cost(s: SearchState, a: SearchAction): CostBreakdown {
    const breakdown = { base: 1, interval: 0, harmony: 0, repetition: 0, rest: 0, total: 0 };
    if (a.pitch === null) breakdown.rest = config.weights.rest * a.duration * 2 / quarterTicks;
    else {
      breakdown.interval = s.lastPitch === null ? 0 : config.weights.interval * Math.abs(a.pitch - s.lastPitch);
      const chord = config.progression[Math.floor(s.time / barTicks)];
      breakdown.harmony = chord.pitchClasses.includes(a.pitch % 12) ? 0 : config.weights.harmony * (s.time % (quarterTicks * 2) === 0 ? 2 : 1);
      breakdown.repetition = s.repetitions > 0 && s.lastPitch === a.pitch ? config.weights.repetition : 0;
    }
    breakdown.total = breakdown.base + breakdown.interval + breakdown.harmony + breakdown.repetition + breakdown.rest;
    return breakdown;
  }
  function heuristic(s: SearchState): number {
    return Math.max(Math.ceil((totalTime - s.time) / Math.max(...durations)),
      config.minDistinctPitches - popcount(s.pitchMask), config.minDistinctDurations - popcount(s.durationMask), 0) +
      config.weights.interval * Math.abs(config.targetPitch - (s.lastPitch ?? config.startPitch));
  }
  return { actions, valid, transition, cost, heuristic, goal };
}

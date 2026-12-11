import { ticksPerBar } from "../music/rhythm.js";
import { getScaleNotes } from "../music/model.js";
import type { MusicalEvent, SearchConfig, SolutionValidation } from "../../types/search.js";

// Deliberately validates the reconstructed events without the search transitions.
export function validateSolution(events: MusicalEvent[], config: SearchConfig): SolutionValidation {
  const barTicks = ticksPerBar(config);
  const pitches = getScaleNotes(config.tonic, config.scale, config.minPitch, config.maxPitch);
  let valid = events.length > 0;
  let time = 0;
  let lastPitch: number | null = null;
  let repetitions = 0;
  let compatible = 0;
  let notes = 0;
  const usedPitches = new Set<number>();
  const usedDurations = new Set<number>();
  for (const [index, event] of events.entries()) {
    valid &&= Number.isInteger(event.start) && event.start === time && Number.isInteger(event.duration) &&
      config.allowedDurations.includes(event.duration) && event.duration > 0 &&
      event.start % barTicks + event.duration <= barTicks && Number.isInteger(event.velocity) && event.velocity >= 0 && event.velocity <= 127;
    if (event.pitch === null) {
      valid &&= config.allowRests && index !== 0 && index !== events.length - 1;
      repetitions = 0;
    } else {
      valid &&= pitches.includes(event.pitch) && (lastPitch === null || Math.abs(event.pitch - lastPitch) <= config.maxInterval);
      repetitions = lastPitch === event.pitch ? repetitions + 1 : 1;
      valid &&= repetitions <= config.maxRepetitions;
      lastPitch = event.pitch;
      usedPitches.add(event.pitch);
      usedDurations.add(event.duration);
      notes++;
      if (config.progression[Math.floor(event.start / barTicks)]?.pitchClasses.includes(event.pitch % 12)) compatible++;
    }
    time += event.duration;
  }
  valid &&= events[0]?.pitch === config.startPitch && events.at(-1)?.pitch === config.targetPitch &&
    time === config.bars * barTicks && usedPitches.size >= config.minDistinctPitches && usedDurations.size >= config.minDistinctDurations;
  return { allConstraintsSatisfied: valid, totalDuration: time, distinctPitches: usedPitches.size,
    distinctDurations: usedDurations.size, harmonicCompatibility: notes ? compatible / notes : null };
}

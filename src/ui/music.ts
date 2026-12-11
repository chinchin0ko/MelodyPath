import { TICKS_PER_BAR, TICKS_PER_QUARTER } from "../core/music/rhythm.js";
import type { Chord, SearchConfig } from "../types/search.js";
import { getScaleNotes } from "../core/music/model.js";
export const NOTE_NAMES = ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];
export const CHORD_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
export const noteName = (pitch: number): string => `${NOTE_NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`;
export type Quality = "major" | "minor" | "diminished";
export function chord(root: number, quality: Quality, index: number): Chord {
  const intervals = quality === "major" ? [0, 4, 7] : quality === "minor" ? [0, 3, 7] : [0, 3, 6];
  return { name: CHORD_NAMES[root] + (quality === "minor" ? "m" : quality === "diminished" ? "°" : ""), root,
    pitchClasses: intervals.map(n => (n + root) % 12), start: index * TICKS_PER_BAR, duration: TICKS_PER_BAR };
}
export function chordQuality(c: Chord): Quality {
  const intervals = c.pitchClasses.map(pc => (pc - c.root + 12) % 12);
  return intervals.includes(4) ? "major" : intervals.includes(6) ? "diminished" : "minor";
}
export const defaultConfig = (): SearchConfig => ({
  ticksPerQuarter: TICKS_PER_QUARTER, tonic: 0, scale: "major", startPitch: 60, targetPitch: 67, minPitch: 60, maxPitch: 72, bars: 1, bpm: 120,
  allowedDurations: [4, 8, 16], progression: [chord(0, "major", 0)], allowRests: false,
  maxInterval: 4, maxRepetitions: 2, minDistinctPitches: 3, minDistinctDurations: 2,
  weights: { interval: 1, harmony: 3, repetition: 2, rest: 1 },
});
export function retune(c: SearchConfig, tonic: number, scale: SearchConfig["scale"], octave: number): SearchConfig {
  const minPitch = (octave + 1) * 12 + tonic;
  const maxPitch = minPitch + 12;
  const pitches = getScaleNotes(tonic, scale, minPitch, maxPitch);
  return { ...c, tonic, scale, minPitch, maxPitch, startPitch: minPitch, targetPitch: pitches[4],
    progression: Array.from({ length: c.bars }, (_, i) => chord(tonic, scale, i)) };
}

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
} as const;

export function getScaleNotes(tonic: number, scale: keyof typeof SCALES, min: number, max: number): number[] {
  const classes = SCALES[scale].map(interval => (tonic + interval) % 12);
  const notes: number[] = [];
  for (let pitch = min; pitch <= max; pitch++) {
    if (classes.includes(pitch % 12)) notes.push(pitch);
  }
  return notes;
}

export const frequency = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);
export { secondsPerTick } from "./rhythm.js";

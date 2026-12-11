import type { Chord, MusicalEvent } from "../types/search.js";
export interface PlaybackEvent extends MusicalEvent { track: "melody" | "harmony" }
export function playbackEvents(melody: MusicalEvent[], progression: Chord[]): PlaybackEvent[] {
  const notes: PlaybackEvent[] = melody.filter(e => e.pitch !== null).map(e => ({ ...e, track: "melody" }));
  for (const c of progression) {
    const root = 48 + c.root;
    for (const pc of c.pitchClasses) {
      notes.push({ pitch: root + (pc - c.root + 12) % 12, start: c.start, duration: c.duration, velocity: 70, track: "harmony" });
    }
  }
  return notes;
}
export function eventWindow(event: MusicalEvent, fromTick: number, secondsPerTick: number) {
  if (event.start + event.duration <= fromTick) return null;
  const elapsedTicks = Math.max(0, fromTick - event.start);
  return { delay: Math.max(0, event.start - fromTick) * secondsPerTick,
    offset: elapsedTicks * secondsPerTick, duration: (event.duration - elapsedTicks) * secondsPerTick };
}

import { describe, expect, it } from "vitest";
import type { MusicalEvent } from "../src/types/search.js";
import { analyzeMelody } from "../src/core/analysis/metrics.js";
import { chord } from "../src/ui/music.js";

const C = chord(0, "major", 0);
const ev = (pitch: number | null, start: number, duration: number): MusicalEvent => ({ pitch, start, duration, velocity: 90 });

describe("H-04: analyzeMelody()", () => {
  it("Do4–Mi4–Sol4: 3 alturas, 2 duraciones, 7 semitonos, salto máximo 4, 3 notas por compás", () => {
    const m = analyzeMelody([ev(60, 0, 8), ev(64, 8, 8), ev(67, 16, 16)], { progression: [C], bars: 1 });
    expect(m.totalNotes).toBe(3);
    expect(m.distinctPitches).toBe(3);
    expect(m.distinctDurations).toBe(2);
    expect(m.totalSemitones).toBe(7);
    expect(m.maxInterval).toBe(4);
    expect(m.notesPerBar).toEqual([3]);
    expect(m.averageNotesPerBar).toBe(3);
    expect(m.totalRests).toBe(0);
    expect(m.harmonicCompatibility).toBe(1);
  });

  it("cuenta silencios y mide el salto a través de ellos", () => {
    const m = analyzeMelody([ev(60, 0, 8), ev(null, 8, 8), ev(64, 16, 8)], { progression: [C], bars: 1 });
    expect(m.totalRests).toBe(1);
    expect(m.totalNotes).toBe(2);
    expect(m.totalSemitones).toBe(4);
    expect(m.maxInterval).toBe(4);
  });

  it("densidad por compás y duración media en varios compases", () => {
    const Am = chord(9, "minor", 1);
    const m = analyzeMelody(
      [ev(60, 0, 8), ev(64, 8, 8), ev(67, 16, 16), ev(69, 32, 8), ev(67, 40, 8)],
      { progression: [C, Am], bars: 2 },
    );
    expect(m.notesPerBar).toEqual([3, 2]);
    expect(m.averageNotesPerBar).toBe(2.5);
    expect(m.averageDurationTicks).toBe(9.6);
    expect(m.averageDurationBeats).toBeCloseTo(1.2);
    expect(m.totalDurationTicks).toBe(48);
    expect(m.rangeSemitones).toBe(9);
  });

  it("compatibilidad armónica parcial: Re4 no pertenece a C", () => {
    const m = analyzeMelody([ev(60, 0, 8), ev(62, 8, 8), ev(64, 16, 8)], { progression: [C], bars: 1 });
    expect(m.harmonicCompatibility).toBeCloseTo(2 / 3);
  });

  it("melodía vacía y de una sola nota: métricas neutras, sin divisiones por cero", () => {
    const empty = analyzeMelody([], { progression: [C], bars: 1 });
    expect(empty.totalNotes).toBe(0);
    expect(empty.totalSemitones).toBe(0);
    expect(empty.maxInterval).toBe(0);
    expect(empty.harmonicCompatibility).toBeNull();
    expect(empty.averageNotesPerBar).toBe(0);
    const one = analyzeMelody([ev(60, 0, 8)], { progression: [C], bars: 1 });
    expect(one.maxInterval).toBe(0);
    expect(one.rangeSemitones).toBe(0);
    expect(one.averageDurationTicks).toBe(8);
  });

  it("sin progresión, la compatibilidad armónica es null", () => {
    const m = analyzeMelody([ev(60, 0, 8), ev(64, 8, 8)]);
    expect(m.harmonicCompatibility).toBeNull();
    expect(m.totalSemitones).toBe(4);
  });
});

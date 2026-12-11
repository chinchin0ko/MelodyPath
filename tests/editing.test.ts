import { describe, expect, it } from "vitest";
import type { MusicalEvent, SearchConfig } from "../src/types/search.js";
import { defaultConfig } from "../src/ui/music.js";
import { analyzeMelody, validateEventsStructural } from "../src/core/project/project.js";
import {
  applyEdit, changeDuration, changePitch, deleteEvent, moveEvent, restsForSpan, splitWithRest,
} from "../src/core/project/editing.js";

// Configuración base: 1 compás, 32 ticks, figuras 4/8/16, Do mayor, C.
const config = (): SearchConfig => defaultConfig();
const base = (): MusicalEvent[] => [
  { pitch: 60, start: 0, duration: 8, velocity: 90 },
  { pitch: 62, start: 8, duration: 8, velocity: 90 },
  { pitch: 64, start: 16, duration: 8, velocity: 90 },
  { pitch: 67, start: 24, duration: 8, velocity: 90 },
];
const expectCovered = (melody: MusicalEvent[], c: SearchConfig = config()) => {
  expect(validateEventsStructural(melody, c)).toEqual([]);
  expect(melody.reduce((sum, e) => sum + e.duration, 0)).toBe(32);
};

describe("edición manual (H-05 / P1-03)", () => {
  it("cambiar altura fuera de escala se permite con advertencia; fuera de MIDI se bloquea", () => {
    const changed = changePitch(base(), 1, 61, config());
    expect(changed.ok).toBe(true);
    if (!changed.ok) return;
    expectCovered(changed.melody);
    expect(analyzeMelody(changed.melody, config()).map(w => w.code)).toContain("out-of-scale");
    expect(changePitch(base(), 1, 200, config())).toMatchObject({ ok: false, error: expect.stringContaining("MIDI") });
    expect(changePitch(base(), 1, 60.5, config())).toMatchObject({ ok: false });
    const withRest = deleteEvent(base(), 1, config());
    expect(withRest.ok).toBe(true);
    if (!withRest.ok) return;
    expect(changePitch(withRest.melody, 1, 62, config())).toMatchObject({ ok: false, error: expect.stringContaining("silencio") });
  });

  it("eliminar una nota deja un silencio explícito y la línea sigue cubierta", () => {
    const deleted = deleteEvent(base(), 1, config());
    expect(deleted.ok).toBe(true);
    if (!deleted.ok) return;
    expect(deleted.melody[1]).toEqual({ pitch: null, start: 8, duration: 8, velocity: 90 });
    expectCovered(deleted.melody);
    expect(deleteEvent(deleted.melody, 1, config())).toMatchObject({ ok: false });
  });

  it("insertar silencio divide la nota y conserva la cobertura", () => {
    const split = splitWithRest(base(), 0, 4, config());
    expect(split.ok).toBe(true);
    if (!split.ok) return;
    expect(split.melody.slice(0, 2)).toEqual([
      { pitch: 60, start: 0, duration: 4, velocity: 90 },
      { pitch: null, start: 4, duration: 4, velocity: 90 },
    ]);
    expectCovered(split.melody);
    expect(splitWithRest(base(), 0, 8, config())).toMatchObject({ ok: false });
    expect(splitWithRest(base(), 0, 0, config())).toMatchObject({ ok: false });
  });

  it("acortar deja silencio; alargar solo puede comer silencios, no notas", () => {
    const shorter = changeDuration(base(), 0, 4, config());
    expect(shorter.ok).toBe(true);
    if (!shorter.ok) return;
    expect(shorter.melody[1]).toEqual({ pitch: null, start: 4, duration: 4, velocity: 90 });
    expectCovered(shorter.melody);
    expect(changeDuration(base(), 0, 16, config())).toMatchObject({ ok: false, error: expect.stringContaining("chocaría") });
    const withRest = deleteEvent(base(), 1, config());
    expect(withRest.ok).toBe(true);
    if (!withRest.ok) return;
    const longer = changeDuration(withRest.melody, 0, 16, config());
    expect(longer.ok).toBe(true);
    if (!longer.ok) return;
    expect(longer.melody[0]).toEqual({ pitch: 60, start: 0, duration: 16, velocity: 90 });
    expectCovered(longer.melody);
    expect(changeDuration(base(), 0, 0, config())).toMatchObject({ ok: false });
    expect(changeDuration(base(), 3, 16, config())).toMatchObject({ ok: false, error: expect.stringContaining("rebasaría") });
  });

  it("mover a un hueco de silencio funciona y el hueco viejo queda en silencio; a una nota se bloquea", () => {
    const withRest = deleteEvent(base(), 1, config());
    expect(withRest.ok).toBe(true);
    if (!withRest.ok) return;
    const moved = moveEvent(withRest.melody, 3, 8, config());
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    expect(moved.melody.find(e => e.start === 8)).toEqual({ pitch: 67, start: 8, duration: 8, velocity: 90 });
    expect(moved.melody.find(e => e.start === 24)).toEqual({ pitch: null, start: 24, duration: 8, velocity: 90 });
    expectCovered(moved.melody);
    expect(moveEvent(base(), 0, 8, config())).toMatchObject({ ok: false, error: expect.stringContaining("superpone") });
    expect(moveEvent(base(), 0, -1, config())).toMatchObject({ ok: false });
    expect(moveEvent(base(), 3, 28, config())).toMatchObject({ ok: false, error: expect.stringContaining("rebasaría") });
  });

  it("los silencios se parten en los límites de compás", () => {
    expect(restsForSpan(24, 16, 32)).toEqual([
      { pitch: null, start: 24, duration: 8, velocity: 90 },
      { pitch: null, start: 32, duration: 8, velocity: 90 },
    ]);
    expect(restsForSpan(0, 8, 32)).toEqual([{ pitch: null, start: 0, duration: 8, velocity: 90 }]);
  });

  it("el silencio reinicia el contador de repeticiones pero conserva la última altura (§28)", () => {
    const c = { ...config(), allowRests: true, maxRepetitions: 1 };
    const repeated: MusicalEvent[] = [
      { pitch: 60, start: 0, duration: 8, velocity: 90 },
      { pitch: 60, start: 8, duration: 8, velocity: 90 },
      { pitch: 64, start: 16, duration: 8, velocity: 90 },
      { pitch: 67, start: 24, duration: 8, velocity: 90 },
    ];
    expect(analyzeMelody(repeated, c).map(w => w.code)).toContain("excess-repetition");
    const withRest: MusicalEvent[] = [
      { pitch: 60, start: 0, duration: 8, velocity: 90 },
      { pitch: null, start: 8, duration: 8, velocity: 90 },
      { pitch: 60, start: 16, duration: 8, velocity: 90 },
      { pitch: 67, start: 24, duration: 8, velocity: 90 },
    ];
    const warnings = analyzeMelody(withRest, c).map(w => w.code);
    expect(warnings).not.toContain("excess-repetition");
    // La última altura se conserva tras el silencio: 60 -> 67 es salto grande.
    expect(warnings).toContain("large-interval");
  });

  it("applyEdit despacha operaciones del panel", () => {
    const result = applyEdit(base(), { type: "pitch", index: 2, pitch: 65 }, config());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.melody[2]?.pitch).toBe(65);
    expect(applyEdit(base(), { type: "move", index: 0, newStart: 16 }, config())).toMatchObject({ ok: false });
  });
});

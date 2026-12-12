import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { MusicalEvent, SearchRequest } from "../src/types/search.js";
import { chord, defaultConfig } from "../src/ui/music.js";
import { playbackEvents } from "../src/audio/timeline.js";
import { createModel, initialState } from "../src/core/search/model.js";
import { search } from "../src/core/search/search.js";
import { PianoRoll, harmonyLaneEvents } from "../src/components/PianoRoll.js";

// Melodía válida de 1 compás (32 ticks, resolución 8) con un silencio:
// Do4 negra (8) · silencio corchea (4) · Mi4 corchea (4) · Sol4 blanca (16).
const melodyWithRest: MusicalEvent[] = [
  { pitch: 60, start: 0, duration: 8, velocity: 90 },
  { pitch: null, start: 8, duration: 4, velocity: 90 },
  { pitch: 64, start: 12, duration: 4, velocity: 90 },
  { pitch: 67, start: 16, duration: 16, velocity: 90 },
];

describe("H-11: pista gráfica de acompañamiento", () => {
  it("Am genera La3, Do4 y Mi4 simultáneos durante un compás", () => {
    const events = playbackEvents([], [chord(9, "minor", 0)]);
    expect(events.map(e => e.pitch)).toEqual([57, 60, 64]);
    expect(events.every(e => e.start === 0 && e.duration === 32 && e.track === "harmony")).toBe(true);
    expect(harmonyLaneEvents([], [chord(9, "minor", 0)]).map(e => e.pitch)).toEqual([57, 60, 64]);
  });

  it("C–Am–F–G genera tres notas simultáneas por compás, una por acorde", () => {
    const progression = [chord(0, "major", 0), chord(9, "minor", 1), chord(5, "major", 2), chord(7, "major", 3)];
    const events = harmonyLaneEvents([], progression);
    expect(events).toHaveLength(12);
    for (const [i, start] of [0, 32, 64, 96].entries()) {
      const bar = events.filter(e => e.start === start);
      expect(bar).toHaveLength(3);
      expect(bar.map(e => e.duration)).toEqual([32, 32, 32]);
      expect(bar.map(e => e.pitch)).toEqual(progression[i].pitchClasses.map(pc => 48 + progression[i].root + ((pc - progression[i].root + 12) % 12)));
    }
  });

  it("el roll dibuja la pista de acompañamiento con La3, Do4 y Mi4 y su propio playhead", () => {
    const config = { ...defaultConfig(), progression: [chord(9, "minor", 0)] };
    const html = renderToString(createElement(PianoRoll, {
      config, melody: melodyWithRest, tick: 8, selected: null, select: () => {}, zoom: 1, busy: false,
    }));
    expect(html).toContain('data-testid="harmony-lane"');
    expect(html).toContain('data-testid="harmony-playhead"');
    expect(html).toContain("La3");
    expect(html).toContain("Do4");
    expect(html).toContain("Mi4");
    expect(html).toContain("Acompañamiento Am: La3");
    // Las tres notas del acorde comparten inicio y duración: mismo compás.
    const notes = [...html.matchAll(/data-testid="harmony-note"[^>]*style="([^"]*)"/g)].map(m => m[1]);
    expect(notes).toHaveLength(3);
    expect(new Set(notes.map(s => /left:([^;]+)/.exec(s)?.[1]))).toEqual(new Set(["0%"]));
    expect(new Set(notes.map(s => /width:([^;]+)/.exec(s)?.[1]))).toEqual(new Set(["calc(100% - 4px)"]));
    // Apiladas en vertical para verse simultáneas: distinta altura cada una.
    expect(new Set(notes.map(s => /top:([^;]+)/.exec(s)?.[1])).size).toBe(3);
  });
});

describe("H-07: silencios seleccionables y sus costos", () => {
  it("el roll dibuja el silencio como botón seleccionable, no como bloque inerte", () => {
    const config = { ...defaultConfig(), progression: [chord(9, "minor", 0)] };
    const html = renderToString(createElement(PianoRoll, {
      config, melody: melodyWithRest, tick: 0, selected: 1, select: () => {}, zoom: 1, busy: false,
    }));
    expect(html).toContain('aria-label="Silencio 2: Corchea, 4 ticks"');
    expect(html).toMatch(/<button[^>]*aria-label="Silencio 2: Corchea, 4 ticks"[^>]*aria-pressed="true"/);
    // Los 4 eventos de la melodía son seleccionables: 3 notas + 1 silencio.
    expect(html).toContain('aria-label="Nota 1: Do4, 8 ticks"');
    expect(html).toContain('aria-label="Nota 3: Mi4, 4 ticks"');
    expect(html).toContain('aria-label="Nota 4: Sol4, 16 ticks"');
  });

  it("los costos individuales de una melodía con silencios suman el total", () => {
    const config = { ...defaultConfig(), allowRests: true };
    const model = createModel(config);
    let state = initialState();
    const totals: number[] = [];
    for (const event of melodyWithRest) {
      const action = { pitch: event.pitch, duration: event.duration };
      expect(model.valid(state, action)).toBe(true);
      const breakdown = model.cost(state, action);
      totals.push(breakdown.total);
      state = model.transition(state, action);
    }
    expect(state.time).toBe(32);
    // Silencio: base 1 + rest 1·4·2/8 = 1 → total 2; resto: 1 + 5 + 4.
    expect(totals).toEqual([1, 2, 5, 4]);
    expect(totals.reduce((a, b) => a + b, 0)).toBe(12);
    let s2 = model.transition(initialState(), { pitch: 60, duration: 8 });
    const restBreakdown = model.cost(s2, { pitch: null, duration: 4 });
    expect(restBreakdown.rest).toBe(1);
    expect(restBreakdown.base).toBe(1);
    expect(restBreakdown.total).toBe(2);
    expect(restBreakdown.interval).toBe(0);
    expect(restBreakdown.harmony).toBe(0);
    expect(restBreakdown.repetition).toBe(0);
  });

  it("en una búsqueda real el desglose por evento suma el costo total", () => {
    const request: SearchRequest = JSON.parse(readFileSync(new URL("../fixtures/core-reference.json", import.meta.url), "utf8"));
    request.config.allowRests = true;
    const result = search(request);
    expect(result.status).toBe("SOLVED");
    expect(result.costBreakdown).not.toBeNull();
    expect(result.totalCost).not.toBeNull();
    const sum = result.costBreakdown!.reduce((acc, b) => acc + b.total, 0);
    expect(sum).toBe(result.totalCost);
    expect(result.costBreakdown!.length).toBe(result.melody!.length);
  });
});

describe("H-22: el rango visual se amplía con las notas editadas", () => {
  // Rango de búsqueda por defecto 60–72; la melodía trae una nota por
  // encima (Sol5, 79) y una por debajo (Do3, 48).
  const melodyOutOfRange: MusicalEvent[] = [
    { pitch: 79, start: 0, duration: 8, velocity: 90 },
    { pitch: 48, start: 8, duration: 8, velocity: 90 },
    { pitch: 60, start: 16, duration: 16, velocity: 90 },
  ];
  it("las notas fuera del rango de búsqueda siguen visibles dentro de la cuadrícula", () => {
    const config = defaultConfig();
    const html = renderToString(createElement(PianoRoll, {
      config, melody: melodyOutOfRange, tick: 0, selected: null, select: () => {}, zoom: 1, busy: false,
    }));
    expect(html).toContain('aria-label="Nota 1: Sol5, 8 ticks"');
    expect(html).toContain('aria-label="Nota 2: Do3, 8 ticks"');
    expect(html).toContain('aria-label="Nota 3: Do4, 16 ticks"');
    // Las teclas del piano también cubren el rango ampliado.
    expect(html).toContain(">Sol5<");
    expect(html).toContain(">Do3<");
    // Ningún bloque queda fuera de la cuadrícula: todos los `top` están
    // dentro de la altura del roll (antes: -179px y 627px con altura 338px).
    const height = Number(/class="roll-body" style="height:(\d+)px"/.exec(html)?.[1]);
    expect(height).toBe((79 - 48 + 1) * 26);
    const tops = [...html.matchAll(/top:(-?\d+)px/g)].map(m => Number(m[1]));
    expect(tops.length).toBeGreaterThan(0);
    for (const top of tops) { expect(top).toBeGreaterThanOrEqual(0); expect(top).toBeLessThan(height); }
  });
  it("sin notas fuera de rango la cuadrícula es la de búsqueda, y el acompañamiento sigue alineado", () => {
    const config = { ...defaultConfig(), progression: [chord(9, "minor", 0)] };
    const html = renderToString(createElement(PianoRoll, {
      config, melody: melodyWithRest, tick: 8, selected: null, select: () => {}, zoom: 1, busy: false,
    }));
    const height = Number(/class="roll-body" style="height:(\d+)px"/.exec(html)?.[1]);
    expect(height).toBe((72 - 60 + 1) * 26);
    expect(html).toContain('data-testid="harmony-lane"');
    expect(html).toContain('data-testid="harmony-note"');
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { defaultConfig, chord } from "../src/ui/music.js";
import { durationName, secondsPerTick, ticksPerBar } from "../src/core/music/rhythm.js";
import { search } from "../src/core/search/search.js";
import { createModel, initialState, stateKey } from "../src/core/search/model.js";
import type { SearchConfig, SearchRequest, SearchState } from "../src/types/search.js";

function onePitch(): SearchConfig {
  return { ...defaultConfig(), maxPitch: 60, targetPitch: 60, minDistinctPitches: 1,
    minDistinctDurations: 1, maxRepetitions: 32, maxInterval: 0 };
}

describe("subdivisiones hasta fusa", () => {
  it.each([[4, 8, 0.25], [2, 16, 0.125], [1, 32, 0.0625]])(
    "%i ticks: %i notas por compás y %f segundos a 120 BPM", (duration, count, seconds) => {
      const config = { ...onePitch(), allowedDurations: [duration] };
      const a = search({ algorithm: "astar", config });
      const u = search({ algorithm: "uniform_cost", config });
      expect(a.status).toBe("SOLVED"); expect(u.status).toBe("SOLVED");
      expect(a.totalCost).toBe(u.totalCost);
      expect(a.ticksPerQuarter).toBe(8);
      expect(a.melody).toHaveLength(count);
      expect(a.validation?.totalDuration).toBe(32);
      expect(a.melody!.every((event, i) => event.start === i * duration && event.duration === duration)).toBe(true);
      expect(duration * secondsPerTick(120, 8)).toBe(seconds);
      expect(ticksPerBar(config) * secondsPerTick(120, 8)).toBe(2);
    });
  it("conserva notas, tiempo, costos y silencios de solicitudes antiguas", () => {
    const old: SearchRequest = JSON.parse(readFileSync(new URL("../fixtures/core-reference.json", import.meta.url), "utf8"));
    old.config.allowRests = true;
    const fine = structuredClone(old);
    fine.config.ticksPerQuarter = 8;
    fine.config.allowedDurations = fine.config.allowedDurations.map(d => d * 4);
    fine.config.progression = fine.config.progression.map(c => ({ ...c, start: c.start * 4, duration: c.duration * 4 }));
    const a = search(old); const b = search(fine);
    expect(a.status).toBe("SOLVED"); expect(b.status).toBe("SOLVED");
    expect(a.ticksPerQuarter).toBe(2); expect(b.ticksPerQuarter).toBe(8);
    expect(a.totalCost).toBe(10); expect(b.totalCost).toBe(10);
    expect(b.melody).toEqual(a.melody!.map(e => ({ ...e, start: e.start * 4, duration: e.duration * 4 })));
    expect(createModel(old.config).cost(initialState(), { pitch: null, duration: 1 })).toEqual(
      createModel(fine.config).cost(initialState(), { pitch: null, duration: 4 }));
  });
  it("conserva acentos de tiempos 1 y 3 y aplica el acorde del siguiente compás", () => {
    const config = { ...defaultConfig(), bars: 2, progression: [chord(0, "major", 0), chord(2, "minor", 1)] };
    const m = createModel(config);
    const action = { pitch: 62, duration: 1 };
    for (const time of [0, 16]) expect(m.cost({ ...initialState(), time }, action).harmony).toBe(6);
    for (const time of [1, 2, 4, 8, 12, 17, 24]) expect(m.cost({ ...initialState(), time }, action).harmony).toBe(3);
    expect(m.cost({ ...initialState(), time: 32 }, action).harmony).toBe(0);
    expect(m.valid({ ...initialState(), time: 31 }, { pitch: 60, duration: 4 })).toBe(false);
  });
  it("valida las unidades explícitas y rechaza duraciones fuera de la resolución", () => {
    expect(search({ algorithm: "astar", config: { ...defaultConfig(), ticksPerQuarter: 4 } }).status).toBe("INVALID_CONFIG");
    expect(search({ algorithm: "astar", config: { ...defaultConfig(), allowedDurations: [3] } }).status).toBe("INVALID_CONFIG");
    expect(search({ algorithm: "astar", config: { ...defaultConfig(), progression: [{ ...chord(0, "major", 0), duration: 8 }] } }).status).toBe("INVALID_CONFIG");
  });
  it("mezcla cinco figuras y verifica la heurística contra costos restantes exactos", () => {
    const config = { ...onePitch(), allowedDurations: [1, 2, 4, 8, 16], minDistinctDurations: 5 };
    const m = createModel(config);
    const costs = new Map<string, number>();
    const states: SearchState[] = [];
    function exact(state: SearchState): number {
      const key = stateKey(state);
      if (costs.has(key)) return costs.get(key)!;
      states.push(state);
      let cost = m.goal(state) ? 0 : Infinity;
      for (const action of m.actions) if (m.valid(state, action)) {
        cost = Math.min(cost, m.cost(state, action).total + exact(m.transition(state, action)));
      }
      costs.set(key, cost); return cost;
    }
    const optimum = exact(initialState());
    expect(Number.isFinite(optimum)).toBe(true);
    for (const state of states) expect(m.heuristic(state)).toBeLessThanOrEqual(costs.get(stateKey(state))!);
    for (const algorithm of ["astar", "uniform_cost"] as const) {
      const result = search({ config, algorithm });
      expect(result.status).toBe("SOLVED"); expect(result.totalCost).toBe(optimum);
      expect(new Set(result.melody!.map(e => e.duration)).size).toBe(5);
    }
  });
});

describe("H-24: nombres de figuras según la resolución vigente", () => {
  it("Q=2 nombra por duración relativa a la negra: 1 tick=corchea, 2=negra, 4=blanca", () => {
    expect(durationName(1, 2)).toBe("Corchea");
    expect(durationName(2, 2)).toBe("Negra");
    expect(durationName(4, 2)).toBe("Blanca");
  });
  it("Q=8 nombra 1=fusa, 2=semicorchea, 4=corchea, 8=negra, 16=blanca", () => {
    expect(durationName(1, 8)).toBe("Fusa");
    expect(durationName(2, 8)).toBe("Semicorchea");
    expect(durationName(4, 8)).toBe("Corchea");
    expect(durationName(8, 8)).toBe("Negra");
    expect(durationName(16, 8)).toBe("Blanca");
  });
  it("duraciones equivalentes en Q=2 y Q=8 muestran las mismas figuras", () => {
    // Una negra son 2 ticks antiguos y 8 finos; una corchea, 1 y 4.
    expect(durationName(2, 2)).toBe(durationName(8, 8));
    expect(durationName(1, 2)).toBe(durationName(4, 8));
    expect(durationName(4, 2)).toBe(durationName(16, 8));
  });
  it("sin resolución se conserva la fina (Q=8) de siempre", () => {
    expect(durationName(8)).toBe("Negra");
    expect(durationName(4)).toBe("Corchea");
    expect(durationName(3, 8)).toBe("3 ticks");
    expect(durationName(3, 2)).toBe("3 ticks");
  });
});

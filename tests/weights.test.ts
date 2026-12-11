import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { MusicalEvent, SearchAction, SearchConfig, SearchRequest, SearchState } from "../src/types/search.js";
import { secondsPerTick } from "../src/core/music/rhythm.js";
import { search } from "../src/core/search/search.js";
import { COST_SCALE, createModel, initialState, stateKey } from "../src/core/search/model.js";
import { validateRequest } from "../src/core/search/validation.js";

const reference = (): SearchRequest => JSON.parse(readFileSync(new URL("../fixtures/core-reference.json", import.meta.url), "utf8"));
const fineReference = (): SearchRequest => JSON.parse(readFileSync(new URL("../fixtures/fine-reference.json", import.meta.url), "utf8"));

/**
 * Oráculo exacto independiente de model.cost: recomputa cada transición en
 * octavos de unidad (×8) con aritmética entera. Pesos en pasos de 0.5 => 2w
 * entero; silencio w·d·2/Q => ×8 es (2w)·d·(8/Q), entero para Q=2 y Q=8.
 * La fórmula se reescribe aquí desde la especificación, no se reutiliza
 * model.cost ni model.heuristic.
 */
function oracleCostEighths(config: SearchConfig, s: SearchState, a: SearchAction): number {
  const w2 = { interval: config.weights.interval * 2, harmony: config.weights.harmony * 2,
    repetition: config.weights.repetition * 2, rest: config.weights.rest * 2 };
  for (const v of Object.values(w2)) expect(Number.isInteger(v)).toBe(true);
  const q = config.ticksPerQuarter ?? 2;
  const barTicks = 4 * q;
  let total = 8; // base
  if (a.pitch === null) {
    total += w2.rest * a.duration * (8 / q);
  } else {
    if (s.lastPitch !== null) total += w2.interval * Math.abs(a.pitch - s.lastPitch) * 4;
    const chord = config.progression[Math.floor(s.time / barTicks)];
    if (!chord.pitchClasses.includes(a.pitch % 12)) {
      total += w2.harmony * (s.time % (q * 2) === 0 ? 2 : 1) * 4;
    }
    if (s.repetitions > 0 && s.lastPitch === a.pitch) total += w2.repetition * 4;
  }
  expect(Number.isInteger(total)).toBe(true);
  return total;
}

/** Óptimo exacto (en octavos) por programación dinámica sobre las transiciones del modelo. */
function oracleOptimumEighths(config: SearchConfig): number {
  const m = createModel(config);
  const memo = new Map<string, number>();
  function exact(state: SearchState): number {
    const key = stateKey(state);
    if (memo.has(key)) return memo.get(key)!;
    let best = m.goal(state) ? 0 : Infinity;
    for (const action of m.actions) {
      if (m.valid(state, action)) best = Math.min(best, oracleCostEighths(config, state, action) + exact(m.transition(state, action)));
    }
    memo.set(key, best);
    return best;
  }
  const optimum = exact(initialState());
  expect(Number.isFinite(optimum)).toBe(true);
  return optimum;
}

/** Costo exacto (en octavos) de una melodía concreta, evento a evento. */
function melodyCostEighths(config: SearchConfig, melody: MusicalEvent[]): number {
  const m = createModel(config);
  let state = initialState();
  let total = 0;
  for (const event of melody) {
    const action = { pitch: event.pitch, duration: event.duration };
    total += oracleCostEighths(config, state, action);
    state = m.transition(state, action);
  }
  return total;
}

/** Comprueba que un resultado SOLVED coincide exactamente con el oráculo (A* y UCS). */
function expectExactOptimum(config: SearchConfig): void {
  const optimum = oracleOptimumEighths(config);
  for (const algorithm of ["astar", "uniform_cost"] as const) {
    const result = search({ algorithm, config });
    expect(result.status).toBe("SOLVED");
    expect(result.optimal).toBe(true);
    expect(result.totalCost! * COST_SCALE).toBe(optimum);
    expect(melodyCostEighths(config, result.melody!)).toBe(optimum);
    expect(result.costBreakdown!.reduce((sum, c) => sum + c.total, 0) * COST_SCALE).toBe(optimum);
    for (const c of result.costBreakdown!) {
      for (const v of [c.base, c.interval, c.harmony, c.repetition, c.rest, c.total]) {
        expect(Number.isInteger(v * COST_SCALE)).toBe(true);
      }
    }
  }
}

describe("dominio de pesos y aritmética exacta (H-02, P0-01)", () => {
  it("rechaza el peso extremo de la auditoría (interval=1e16)", () => {
    // Caso H-02: el óptimo matemático exacto era 70.000.000.000.000.003 y el
    // motor reportaba 70.000.000.000.000.000 (se perdían las 3 unidades base).
    // Ahora se rechaza en vez de certificar un costo falso.
    const request = reference();
    request.config.weights.interval = 1e16;
    expect(search(request).status).toBe("INVALID_CONFIG");
    expect(validateRequest(request).join(" ")).toContain("interval");
  });
  it.each([
    { interval: 0.25 }, { interval: 0.1 }, { harmony: 100.5 }, { repetition: -0.5 },
    { rest: 101 }, { interval: Number.MAX_VALUE }, { interval: Number.NaN },
  ])("rechaza peso fuera de dominio %j", patch => {
    const request = reference();
    Object.assign(request.config.weights, patch);
    expect(search(request).status).toBe("INVALID_CONFIG");
  });
  it.each([{ interval: 0 }, { interval: 0.5 }, { interval: 100 }, { rest: 99.5 }])(
    "acepta peso en dominio %j", patch => {
      const request = reference();
      Object.assign(request.config.weights, patch);
      expect(search(request).status).toBe("SOLVED");
    });
  it("peso máximo permitido (interval=100): costo exacto verificado con oráculo", () => {
    const request = reference();
    request.config.weights.interval = 100;
    expectExactOptimum(request.config);
  });
  it("pesos fraccionarios con silencios coinciden con el oráculo en ambas resoluciones", () => {
    const old = reference();
    Object.assign(old.config, { allowRests: true,
      weights: { interval: 0.5, harmony: 2.5, repetition: 1.5, rest: 0.5 } });
    const fine = structuredClone(old);
    fine.config.ticksPerQuarter = 8;
    fine.config.allowedDurations = fine.config.allowedDurations.map(d => d * 4);
    fine.config.progression = fine.config.progression.map(c => ({ ...c, start: c.start * 4, duration: c.duration * 4 }));
    expectExactOptimum(old.config);
    expectExactOptimum(fine.config);
    expect(search({ algorithm: "astar", config: fine.config }).totalCost)
      .toBe(search({ algorithm: "astar", config: old.config }).totalCost);
  });
  it("el costo de silencio mínimo (1/8) es entero en unidades escaladas", () => {
    const config = fineReference().config;
    config.weights.rest = 0.5;
    const m = createModel(config);
    const scaled = m.costScaled(initialState(), { pitch: null, duration: 1 });
    expect(scaled.rest).toBe(1);
    expect(scaled.total).toBe(9);
    expect(m.cost(initialState(), { pitch: null, duration: 1 }).total).toBe(1.125);
    expect(COST_SCALE).toBe(8);
  });
  it("la referencia de costo 10 se conserva en ambos fixtures y algoritmos", () => {
    for (const request of [reference(), fineReference()]) {
      for (const algorithm of ["astar", "uniform_cost"] as const) {
        expect(search({ ...request, algorithm }).totalCost).toBe(10);
      }
    }
  });
});

describe("tempo unificado 40–240 (H-03)", () => {
  it.each([40, 120, 240])("acepta BPM %i", bpm => {
    const request = reference();
    request.config.bpm = bpm;
    expect(search(request).status).toBe("SOLVED");
  });
  it.each([0, -1, 39, 241, Number.MIN_VALUE, Number.MAX_VALUE, Number.POSITIVE_INFINITY, Number.NaN])(
    "rechaza BPM %s", bpm => {
      const request = reference();
      request.config.bpm = bpm;
      expect(search(request).status).toBe("INVALID_CONFIG");
    });
  it("segundos por tick finitos en los extremos del rango", () => {
    expect(secondsPerTick(40, 2)).toBe(0.75);
    expect(secondsPerTick(240, 8)).toBe(0.03125);
    expect(Number.isFinite(secondsPerTick(40, 8))).toBe(true);
    expect(Number.isFinite(secondsPerTick(240, 2))).toBe(true);
  });
});

describe("máximos operativos de presupuestos (H-10)", () => {
  it.each([
    ["maxExecutionTimeMs", 60_000], ["maxExpandedStates", 1_000_000], ["maxGeneratedStates", 10_000_000],
    ["maxFrontierSize", 1_000_000], ["maxRegisteredStates", 2_000_000], ["progressIntervalMs", 60_000],
  ] as const)("acepta %s en su máximo (%i) y rechaza por encima", (key, max) => {
    expect(search({ ...reference(), limits: { [key]: max } }).status).toBe("SOLVED");
    expect(search({ ...reference(), limits: { [key]: max + 1 } }).status).toBe("INVALID_CONFIG");
    expect(search({ ...reference(), limits: { [key]: 0 } }).status).toBe("INVALID_CONFIG");
  });
});

describe("precedencia de terminación (H-12)", () => {
  it("OPEN agotada devuelve NO_SOLUTION aunque el reloj alcance el límite justo después", () => {
    const request = reference();
    request.config.maxInterval = 0; // meta inalcanzable: OPEN se agota
    request.limits = { maxExecutionTimeMs: 5 };
    // Calibración: contar las lecturas del reloj de una búsqueda sin límite.
    // La lectura que agota OPEN es la penúltima (la última es finish()).
    let probeCalls = 0;
    expect(search(request, { now: () => { probeCalls++; return 0; } }).status).toBe("NO_SOLUTION");
    expect(probeCalls).toBeGreaterThan(2);
    let calls = 0;
    const result = search(request, { now: () => { calls++; return calls <= probeCalls - 2 ? 0 : 5; } });
    expect(result.status).toBe("NO_SOLUTION");
    expect(result.limitReason).toBeUndefined();
  });
  it("la cancelación conserva su precedencia sobre el agotamiento", () => {
    const request = reference();
    request.config.maxInterval = 0;
    request.limits = { maxExecutionTimeMs: 5 };
    expect(search(request, { now: () => 5, isCancelled: () => true }).status).toBe("CANCELLED");
  });
});

describe("mensaje de versión (H-14)", () => {
  it("menciona la versión y el alcance reales (0.3.0 / E2)", () => {
    const request = reference();
    request.config.maxPitch = 84; // 15 alturas en Do mayor: supera el máximo de 8
    const errors = validateRequest(request);
    expect(errors).toContain("Core v0.3.0 (E2) admite de una a ocho alturas disponibles.");
    expect(search(request).status).toBe("INVALID_CONFIG");
  });
});

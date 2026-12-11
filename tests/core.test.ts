import { readFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import type { SearchRequest } from "../src/types/search.js";
import { getScaleNotes, frequency, secondsPerTick } from "../src/core/music/model.js";
import { search } from "../src/core/search/search.js";
import { createModel, initialState, stateKey } from "../src/core/search/model.js";
import { validateSolution } from "../src/core/search/solution.js";
import { PriorityQueue } from "../src/core/search/priorityQueue.js";
import type { SearchState } from "../src/types/search.js";

const reference = (): SearchRequest => JSON.parse(readFileSync(new URL("../fixtures/core-reference.json", import.meta.url), "utf8"));

describe("modelo musical y transiciones", () => {
  it("representa escalas y tiempo sin depender del navegador", () => {
    expect(getScaleNotes(0, "major", 60, 72)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(getScaleNotes(9, "minor", 69, 81)).toEqual([69, 71, 72, 74, 76, 77, 79, 81]);
    expect(frequency(69)).toBe(440);
    expect(secondsPerTick(120) * 32).toBe(8);
  });
  it("conserva la última altura tras silencio y reinicia repeticiones", () => {
    const request = reference();
    request.config.allowRests = true;
    const m = createModel(request.config);
    const first = m.transition(initialState(), { pitch: 60, duration: 1 });
    const rest = m.transition(first, { pitch: null, duration: 1 });
    expect(rest.lastPitch).toBe(60);
    expect(rest.repetitions).toBe(0);
    expect(m.transition(rest, { pitch: 60, duration: 1 }).repetitions).toBe(1);
    expect(m.cost(rest, { pitch: 60, duration: 1 }).repetition).toBe(0);
    expect(m.cost(rest, { pitch: 64, duration: 1 }).interval).toBe(4);
    expect(m.cost(first, { pitch: null, duration: 2 }).total).toBe(3);
    expect(m.valid(rest, { pitch: 67, duration: 1 })).toBe(false);
    expect(m.valid(initialState(), { pitch: null, duration: 1 })).toBe(false);
    expect(m.valid({ ...rest, time: 7 }, { pitch: null, duration: 1 })).toBe(false);
  });
  it("rechaza notas fuera de escala, repeticiones y cruces de compás", () => {
    const m = createModel(reference().config);
    expect(m.valid(initialState(), { pitch: 61, duration: 1 })).toBe(false);
    const state = { ...initialState(), time: 3, lastPitch: 60, repetitions: 2 };
    expect(m.valid(state, { pitch: 60, duration: 1 })).toBe(false);
    expect(m.valid({ ...state, time: 7 }, { pitch: 64, duration: 2 })).toBe(false);
  });
  it("el heap respeta prioridad y desempate en una secuencia amplia", () => {
    const heap = new PriorityQueue<{ priority: number; order: number }>((a, b) => a.priority - b.priority || a.order - b.order);
    const values = Array.from({ length: 500 }, (_, order) => ({ priority: (order * 37) % 23, order }));
    values.forEach(value => heap.push(value));
    expect(values.map(() => heap.pop())).toEqual([...values].sort((a, b) => a.priority - b.priority || a.order - b.order));
    expect(heap.pop()).toBeUndefined();
  });
});

describe("búsqueda y certificación", () => {
  it.each(["astar", "uniform_cost"] as const)("%s alcanza el costo óptimo 10 y reconstruye una solución válida", algorithm => {
    const request = reference();
    request.algorithm = algorithm;
    const result = search(request);
    expect(result.status).toBe("SOLVED");
    expect(result.optimal).toBe(true);
    expect(result.totalCost).toBe(10);
    expect(result.validation?.allConstraintsSatisfied).toBe(true);
    expect(result.costBreakdown?.reduce((sum, c) => sum + c.total, 0)).toBe(10);
    expect(result.statistics?.expandedStates).toBeGreaterThan(0);
    const repeat = search(request);
    expect(repeat.melody).toEqual(result.melody);
    expect(repeat.statistics).toEqual({ ...result.statistics, executionTimeMs: repeat.statistics!.executionTimeMs });
    expect(request).toEqual({ ...reference(), algorithm });
  });
  it("el validador independiente detecta edición inválida", () => {
    const request = reference();
    const melody = search(request).melody!;
    melody[1].pitch = 61;
    expect(validateSolution(melody, request.config).allConstraintsSatisfied).toBe(false);
    melody[1].pitch = 64;
    melody[1].start = 1;
    expect(validateSolution(melody, request.config).allConstraintsSatisfied).toBe(false);
  });
  it("distingue un problema válido insoluble", () => {
    const request = reference();
    request.config.maxInterval = 0;
    const result = search(request);
    expect(result.status).toBe("NO_SOLUTION");
    expect(result.optimal).toBe(false);
    expect(result.melody).toBeNull();
  });
  it.each([false, true])("compara ambos algoritmos y la heurística con costos exactos; silencios=%s", allowRests => {
    const request = reference();
    Object.assign(request.config, { maxPitch: 64, targetPitch: 64, minDistinctPitches: 2, allowRests, allowedDurations: [2, 4] });
    const m = createModel(request.config);
    const exactCosts = new Map<string, number>();
    const states: SearchState[] = [];
    // Exhaustive dynamic programming on the acyclic graph; no heap or A* involved.
    function exact(state: SearchState): number {
      const key = stateKey(state);
      if (exactCosts.has(key)) return exactCosts.get(key)!;
      states.push(state);
      let cost = m.goal(state) ? 0 : Infinity;
      for (const action of m.actions) {
        if (m.valid(state, action)) cost = Math.min(cost, m.cost(state, action).total + exact(m.transition(state, action)));
      }
      exactCosts.set(key, cost);
      return cost;
    }
    const optimum = exact(initialState());
    expect(Number.isFinite(optimum)).toBe(true);
    for (const state of states) {
      expect(m.heuristic(state)).toBeLessThanOrEqual(exactCosts.get(stateKey(state))!);
      if (m.goal(state)) expect(m.heuristic(state)).toBe(0);
    }
    for (const algorithm of ["astar", "uniform_cost"] as const) {
      expect(search({ ...request, algorithm }).totalCost).toBe(optimum);
    }
  });
  it("permite extraer la meta al alcanzar exactamente el presupuesto de expansiones", () => {
    const request = reference();
    const expanded = search(request).statistics!.expandedStates;
    request.limits = { maxExpandedStates: expanded };
    expect(search(request).status).toBe("SOLVED");
  });
});

describe("contratos y presupuestos", () => {
  it.each([
    ["maxExpandedStates", "STATE_LIMIT", "expanded"],
    ["maxGeneratedStates", "STATE_LIMIT", "generated"],
    ["maxRegisteredStates", "STATE_LIMIT", "registered"],
    ["maxFrontierSize", "FRONTIER_LIMIT", "frontier"],
  ])("respeta %s", (key, status, reason) => {
    const result = search({ ...reference(), limits: { [key]: 1 } });
    expect(result.status).toBe(status);
    expect(result.limitReason).toBe(reason);
    expect(result.melody).toBeNull();
    expect(result.totalCost).toBeNull();
    expect(result.optimal).toBe(false);
  });
  it("prueba tiempo mediante reloj controlado y cancelación cooperativa", () => {
    let tick = 0;
    const timed = search({ ...reference(), limits: { maxExecutionTimeMs: 5 } }, { now: () => tick++ });
    expect(timed.status).toBe("TIME_LIMIT");
    expect(timed.limitReason).toBe("time");
    expect(search(reference(), { isCancelled: () => true }).status).toBe("CANCELLED");
  });
  it("informa progreso y distingue errores inesperados", () => {
    let tick = 0;
    let reports = 0;
    const request = { ...reference(), limits: { progressIntervalMs: 1 } };
    expect(search(request, { now: () => tick++, onProgress: () => { reports++; } }).status).toBe("SOLVED");
    expect(reports).toBeGreaterThan(0);
    expect(search(request, { isCancelled: () => { throw new Error("Fallo controlado"); } }).status).toBe("ERROR");
  });
  it("rechaza estructuras JSON incorrectas sin inventar algoritmo", () => {
    for (const input of [null, [], {}, { algorithm: "unknown" }, { ...reference(), limits: { maxExpandedStates: -1 } }]) {
      expect(search(input).status).toBe("INVALID_CONFIG");
    }
    expect(search({}).algorithm).toBeNull();
  });
  it.each([
    { allowedDurations: [] }, { allowedDurations: [1, 1] }, { startPitch: 61 }, { bars: 5 },
    { minPitch: 73 }, { maxPitch: 90 }, { minDistinctDurations: 4 }, { allowRests: "true" },
    { weights: { interval: -1, harmony: 3, repetition: 2, rest: 1 } },
    { weights: { interval: Number.MAX_VALUE, harmony: 3, repetition: 2, rest: 1 } },
    { progression: [{ name: "C", root: 0, pitchClasses: [0, 4, 8], start: 0, duration: 8 }] },
  ])("rechaza configuración inválida %j", patch => {
    const request = reference();
    expect(search({ ...request, config: { ...request.config, ...patch } }).status).toBe("INVALID_CONFIG");
  });
  it("el comando emite JSON utilizable y diagnostica rutas inexistentes", () => {
    const output = execFileSync(process.execPath, ["--import", "tsx", "scripts/run-search.ts", "fixtures/core-reference.json"], { encoding: "utf8" });
    expect(JSON.parse(output).totalCost).toBe(10);
    const missing = spawnSync(process.execPath, ["--import", "tsx", "scripts/run-search.ts", "fixtures/no-existe.json"], { encoding: "utf8" });
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain("ENOENT");
    expect(missing.stdout).toBe("");
  });
});

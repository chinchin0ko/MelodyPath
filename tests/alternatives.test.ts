import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { MusicalEvent, SearchRequest, SearchState } from "../src/types/search.js";
import { search } from "../src/core/search/search.js";
import { COST_SCALE, createModel, initialState } from "../src/core/search/model.js";
import { searchAlternatives, MAX_ALTERNATIVES } from "../src/core/search/alternatives.js";

const fine = (): SearchRequest =>
  JSON.parse(readFileSync(new URL("../fixtures/fine-reference.json", import.meta.url), "utf8"));
const legacy = (): SearchRequest =>
  JSON.parse(readFileSync(new URL("../fixtures/core-reference.json", import.meta.url), "utf8"));

describe("propuestas alternativas (RF-18, P3-01)", () => {
  it.each(["astar", "uniform_cost"] as const)("con %s devuelve 3 soluciones distintas, válidas y con costos no decrecientes", algorithm => {
    const request = fine();
    request.algorithm = algorithm;
    const alternatives = searchAlternatives(request);
    expect(alternatives).toHaveLength(MAX_ALTERNATIVES);
    const melodies = alternatives.map(a => JSON.stringify(a.melody));
    expect(new Set(melodies).size).toBe(alternatives.length);
    const costs = alternatives.map(a => a.totalCost!);
    expect(costs[0]).toBe(10); // La referencia de costo 10 se conserva.
    for (let i = 1; i < costs.length; i++) expect(costs[i]).toBeGreaterThanOrEqual(costs[i - 1]!);
    for (const alt of alternatives) {
      expect(alt.status).toBe("SOLVED");
      expect(alt.optimal).toBe(true); // Óptima de su problema restringido.
      expect(alt.validation?.allConstraintsSatisfied).toBe(true);
    }
  });

  it("respeta count y la resolución antigua (Q=2)", () => {
    expect(searchAlternatives(fine(), { count: 1 })).toHaveLength(1);
    const two = searchAlternatives(legacy(), { count: 2 });
    expect(two).toHaveLength(2);
    expect(two[0]!.totalCost).toBe(10);
    expect(two[1]!.totalCost).toBeGreaterThanOrEqual(10);
    expect(JSON.stringify(two[0]!.melody)).not.toBe(JSON.stringify(two[1]!.melody));
    expect(searchAlternatives(fine(), { count: 99 })).toHaveLength(MAX_ALTERNATIVES);
  });

  it("devuelve las conseguidas cuando no hay más soluciones distintas", () => {
    const request = fine();
    request.config.maxInterval = 0; // Inicio 60, objetivo 67: sin solución.
    expect(searchAlternatives(request)).toEqual([]);
  });

  it("la exclusión exacta cambia la melodía sin bajar el costo", () => {
    const request = fine();
    const first = search(request);
    expect(first.totalCost).toBe(10);
    const second = search(request, { excludedMelodies: [first.melody!] });
    expect(second.status).toBe("SOLVED");
    expect(JSON.stringify(second.melody)).not.toBe(JSON.stringify(first.melody));
    expect(second.totalCost).toBeGreaterThanOrEqual(10);
    expect(second.validation?.allConstraintsSatisfied).toBe(true);
    // Excluir las dos primeras no devuelve ninguna de ellas.
    const third = search(request, { excludedMelodies: [first.melody!, second.melody!] });
    expect(third.status).toBe("SOLVED");
    expect(JSON.stringify(third.melody)).not.toBe(JSON.stringify(first.melody));
    expect(JSON.stringify(third.melody)).not.toBe(JSON.stringify(second.melody));
    expect(third.totalCost).toBeGreaterThanOrEqual(second.totalCost!);
  });

  it("también funciona con silencios permitidos", () => {
    const request = fine();
    request.config.allowRests = true;
    const alternatives = searchAlternatives(request);
    expect(alternatives.length).toBeGreaterThanOrEqual(2);
    const costs = alternatives.map(a => a.totalCost!);
    for (let i = 1; i < costs.length; i++) expect(costs[i]).toBeGreaterThanOrEqual(costs[i - 1]!);
    for (const alt of alternatives) expect(alt.validation?.allConstraintsSatisfied).toBe(true);
  });

  // H-25: divergencia absorbente (-1). Si el contador volviera a 0 al
  // divergir, el camino óptimo M se excluiría por error al prohibir su
  // sufijo M[1:]: el primer evento diverge de M[1], el contador se
  // reiniciaría y el resto del camino coincidiría con todo el sufijo,
  // alcanzando su longitud en la meta aunque M ≠ M[1:].
  it("H-25: un camino que diverge no se excluye aunque su sufijo coincida con lo prohibido", () => {
    const request = fine();
    const first = search(request);
    const melody = first.melody!;
    expect(melody.length).toBeGreaterThan(1);
    // Precondición del caso: el primer evento difiere del segundo.
    expect(melody[0]!.pitch !== melody[1]!.pitch || melody[0]!.duration !== melody[1]!.duration).toBe(true);
    const suffix = melody.slice(1);
    const result = search(request, { excludedMelodies: [suffix] });
    expect(result.status).toBe("SOLVED");
    expect(JSON.stringify(result.melody)).toBe(JSON.stringify(melody));
    expect(result.totalCost).toBe(first.totalCost);
  });

  // H-25, oráculo independiente: enumeración exhaustiva (DFS sobre las
  // acciones válidas del modelo, sin usar search() ni su exclusión) de una
  // instancia pequeña. Las primeras alternativas deben tener exactamente
  // los costos más bajos del oráculo, ser melodías del oráculo con ese
  // costo, no repetirse y salir en orden no decreciente.
  it("H-25: las primeras alternativas coinciden con la enumeración exhaustiva", () => {
    const request = fine();
    request.config.maxPitch = 67;
    request.config.allowedDurations = [8, 16];
    request.config.minDistinctPitches = 2;
    request.config.minDistinctDurations = 1;
    const model = createModel(request.config);
    const oracle: { melody: MusicalEvent[]; cost: number }[] = [];
    const walk = (state: SearchState, events: MusicalEvent[], scaled: number): void => {
      if (events.length > 0 && model.goal(state)) {
        oracle.push({ melody: events, cost: scaled / COST_SCALE });
        return;
      }
      for (const action of model.actions) {
        if (!model.valid(state, action)) continue;
        walk(model.transition(state, action),
          [...events, { pitch: action.pitch, duration: action.duration, start: state.time, velocity: 90 }],
          scaled + model.costScaled(state, action).total);
      }
    };
    walk(initialState(), [], 0);
    oracle.sort((a, b) => a.cost - b.cost);
    expect(oracle.length).toBeGreaterThanOrEqual(MAX_ALTERNATIVES);
    // El oráculo no repite melodías: cada camino completo es único.
    expect(new Set(oracle.map(o => JSON.stringify(o.melody))).size).toBe(oracle.length);
    const oracleCost = new Map(oracle.map(o => [JSON.stringify(o.melody), o.cost]));

    for (const algorithm of ["astar", "uniform_cost"] as const) {
      const alternatives = searchAlternatives({ ...request, algorithm });
      expect(alternatives).toHaveLength(MAX_ALTERNATIVES);
      expect(alternatives.map(a => a.totalCost)).toEqual(oracle.slice(0, MAX_ALTERNATIVES).map(o => o.cost));
      const keys = alternatives.map(a => JSON.stringify(a.melody));
      expect(new Set(keys).size).toBe(keys.length);
      for (const alt of alternatives) {
        expect(oracleCost.get(JSON.stringify(alt.melody))).toBe(alt.totalCost);
        expect(alt.validation?.allConstraintsSatisfied).toBe(true);
      }
    }

    // Exclusión exacta contra el oráculo: prohibir todas las melodías
    // salvo la más cara devuelve exactamente esa; prohibirlas todas deja
    // la instancia sin solución.
    const last = oracle[oracle.length - 1]!;
    const onlyLast = search(request, { excludedMelodies: oracle.slice(0, -1).map(o => o.melody) });
    expect(onlyLast.status).toBe("SOLVED");
    expect(JSON.stringify(onlyLast.melody)).toBe(JSON.stringify(last.melody));
    expect(onlyLast.totalCost).toBe(last.cost);
    const noneLeft = search(request, { excludedMelodies: oracle.map(o => o.melody) });
    expect(noneLeft.status).toBe("NO_SOLUTION");
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { SearchRequest } from "../src/types/search.js";
import { search } from "../src/core/search/search.js";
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
});

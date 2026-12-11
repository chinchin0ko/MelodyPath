import type { SearchResult } from "../../types/search.js";
import { search, type SearchOptions } from "./search.js";

// Propuestas alternativas (RF-18, P3-01; v1.1: opcional posterior).
//
// Estrategia: la primera alternativa es la solución óptima. Cada siguiente
// se obtiene re-ejecutando la misma búsqueda con todas las melodías ya
// encontradas excluidas exactamente (SearchOptions.excludedMelodies), así
// que cada una es la óptima del problema restringido y, por tanto, su costo
// no puede ser menor que el de la anterior: los costos salen en orden no
// decreciente. Excluir solo la última no bastaría: la búsqueda volvería a
// devolver la óptima original.
//
// Cada resultado pasa por la misma validación independiente de search()
// (validateSolution + comprobación de costo reconstruido), de modo que una
// alternativa es una solución válida completa, no una variación sin
// comprobar. Si una ejecución no resuelve (sin solución, límite o
// cancelación), se devuelven las alternativas conseguidas hasta ahí.

export interface AlternativesOptions extends SearchOptions {
  /** Número de alternativas a intentar (1–3; por defecto 3). */
  count?: number;
}

export const MAX_ALTERNATIVES = 3;

export function searchAlternatives(input: unknown, options: AlternativesOptions = {}): SearchResult[] {
  const count = Math.max(1, Math.min(MAX_ALTERNATIVES, Math.floor(options.count ?? MAX_ALTERNATIVES)));
  const { count: _ignored, ...searchOptions } = options;
  const alternatives: SearchResult[] = [];
  for (let i = 0; i < count; i++) {
    const excluded = alternatives.map(a => a.melody!);
    const result = search(input, {
      ...searchOptions,
      ...(excluded.length ? { excludedMelodies: excluded } : {}),
    });
    if (result.status !== "SOLVED" || !result.melody || result.totalCost === null) break;
    alternatives.push(result);
  }
  return alternatives;
}

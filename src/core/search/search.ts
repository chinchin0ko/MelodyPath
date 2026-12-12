import { ticksPerQuarter } from "../music/rhythm.js";
import type { CostBreakdown, LimitReason, MusicalEvent, SearchAction, SearchRequest, SearchResult, SearchState, SearchStatistics, SearchStatus } from "../../types/search.js";
import { COST_SCALE, createModel, initialState, stateKey } from "./model.js";
import { PriorityQueue } from "./priorityQueue.js";
import { normalizeRequest, validateRequest } from "./validation.js";
import { validateSolution } from "./solution.js";

interface Node { state: SearchState; g: number; f: number; order: number; parent: Node | null; action: SearchAction | null;
  /**
   * Por cada melodía excluida, cuántos eventos iniciales del camino coinciden
   * con ella; -1 = el camino ya divergió definitivamente de esa melodía
   * (estado absorbente, H-25). El 0 solo significa «aún no se consume
   * ningún evento»: sin el -1, un camino divergido se confundía con uno que
   * todavía puede coincidir con el prefijo excluido.
   */
  banned: number[] }
export interface SearchOptions {
  now?: () => number;
  isCancelled?: () => boolean;
  onProgress?: (statistics: SearchStatistics) => void;
  /**
   * Melodías que la búsqueda debe evitar (RF-18, P3-01). Cada una se excluye
   * exactamente: el camino que la reproduce completa no se devuelve. La
   * exclusión vive en la identidad del estado (clave = estado + prefijos
   * coincidentes), así que dos caminos que llegan al mismo estado con el
   * mismo prefijo se fusionan igual que antes y la optimalidad del problema
   * restringido se conserva: un camino que diverge de la melodía prohibida
   * nunca vuelve a coincidir con su inicio, y uno que la sigue tiene el
   * mismo futuro prohibido que cualquier otro con igual prefijo.
   */
  excludedMelodies?: MusicalEvent[][];
}

export function search(input: unknown, options: SearchOptions = {}): SearchResult {
  const suppliedAlgorithm = (input as Partial<SearchRequest> | null)?.algorithm;
  const algorithm = suppliedAlgorithm === "astar" || suppliedAlgorithm === "uniform_cost" ? suppliedAlgorithm : null;
  const empty = (status: SearchStatus): SearchResult => ({ status, algorithm, ticksPerQuarter: null, optimal: false, totalCost: null,
    melody: null, costBreakdown: null, statistics: null, validation: null });
  const errors = validateRequest(input);
  if (errors.length) return { ...empty("INVALID_CONFIG"), errors };
  const { config, limits } = normalizeRequest(input as SearchRequest);
  const excluded = (options.excludedMelodies ?? []).filter(m => m.length > 0);
  const nodeKey = (state: SearchState, banned: number[]): string =>
    excluded.length ? `${stateKey(state)}|${banned.join(",")}` : stateKey(state);
  const now = options.now ?? (() => performance.now());
  const started = now();
  let lastProgress = started;
  const statistics: SearchStatistics = { executionTimeMs: 0, generatedStates: 0, expandedStates: 0,
    registeredStates: 1, maxFrontierSize: 1, discardedDominated: 0, discardedInvalid: 0, stalePops: 0 };
  const finish = (status: SearchStatus, limitReason?: LimitReason): SearchResult => ({ ...empty(status), ticksPerQuarter: ticksPerQuarter(config),
    statistics: { ...statistics, executionTimeMs: now() - started }, ...(limitReason ? { limitReason } : {}) });
  const interruption = (): SearchResult | null => {
    if (options.isCancelled?.()) return finish("CANCELLED");
    if (now() - started >= limits.maxExecutionTimeMs) return finish("TIME_LIMIT", "time");
    return null;
  };
  try {
    const model = createModel(config);
    // g y f se acumulan en unidades escaladas (×8, enteros exactos, H-02);
    // solo se convierten a unidades de presentación al devolver el resultado.
    const h = algorithm === "astar" ? model.heuristicScaled : () => 0;
    let order = 0;
    const state = initialState();
    const open = new PriorityQueue<Node>((a, b) => a.f - b.f || a.order - b.order);
    const initialBanned = excluded.map(() => 0);
    open.push({ state, g: 0, f: h(state), order: order++, parent: null, action: null, banned: initialBanned });
    const bestG = new Map([[nodeKey(state, initialBanned), 0]]);
    while (open.size) {
      const interrupted = interruption();
      if (interrupted) return interrupted;
      const node = open.pop()!;
      if (node.g > bestG.get(nodeKey(node.state, node.banned))!) { statistics.stalePops++; continue; }
      if (model.goal(node.state)) {
        // Camino prohibido completo: no se devuelve; la búsqueda continúa
        // con el resto de la frontera (RF-18).
        if (excluded.some((m, i) => node.banned[i] === m.length)) continue;
        const chain: Node[] = [];
        for (let cursor = node; cursor.parent !== null; cursor = cursor.parent) chain.push(cursor);
        chain.reverse();
        const melody: MusicalEvent[] = chain.map(n => ({ ...n.action!, start: n.parent!.state.time, velocity: 90 }));
        const costBreakdown: CostBreakdown[] = chain.map(n => model.cost(n.parent!.state, n.action!));
        const scaledTotal = chain.map(n => model.costScaled(n.parent!.state, n.action!).total)
          .reduce((sum, c) => sum + c, 0);
        const validation = validateSolution(melody, config);
        if (!validation.allConstraintsSatisfied || scaledTotal !== node.g) {
          throw new Error("La solución reconstruida no supera la validación independiente.");
        }
        const stopped = interruption();
        if (stopped) return stopped;
        return { ...finish("SOLVED"), optimal: true, totalCost: node.g / COST_SCALE, melody, costBreakdown, validation };
      }
      if (statistics.expandedStates >= limits.maxExpandedStates) return finish("STATE_LIMIT", "expanded");
      statistics.expandedStates++;
      for (const action of model.actions) {
        const stopped = interruption();
        if (stopped) return stopped;
        if (!model.valid(node.state, action)) { statistics.discardedInvalid++; continue; }
        if (statistics.generatedStates >= limits.maxGeneratedStates) return finish("STATE_LIMIT", "generated");
        const next = model.transition(node.state, action);
        statistics.generatedStates++;
        const g = node.g + model.costScaled(node.state, action).total;
        const childBanned = node.banned.map((b, i) => {
          // H-25: -1 es absorbente. Una vez que el camino diverge de la
          // melodía excluida ya no puede reproducirla completa, aunque un
          // sufijo posterior coincida con su inicio; volver a 0 permitiría
          // excluir por error un camino distinto del prohibido. También
          // diverge si el camino continúa tras agotar la melodía excluida
          // (b === longitud): ya no es esa melodía exacta.
          if (b < 0) return -1;
          const bannedMelody = excluded[i]!;
          return b < bannedMelody.length && action.pitch === bannedMelody[b]!.pitch &&
            action.duration === bannedMelody[b]!.duration ? b + 1 : -1;
        });
        const key = nodeKey(next, childBanned);
        if (g >= (bestG.get(key) ?? Infinity)) { statistics.discardedDominated++; continue; }
        if (!bestG.has(key) && bestG.size >= limits.maxRegisteredStates) return finish("STATE_LIMIT", "registered");
        if (open.size >= limits.maxFrontierSize) return finish("FRONTIER_LIMIT", "frontier");
        bestG.set(key, g);
        open.push({ state: next, g, f: g + h(next), order: order++, parent: node, action, banned: childBanned });
        statistics.registeredStates = bestG.size;
        statistics.maxFrontierSize = Math.max(statistics.maxFrontierSize, open.size);
      }
      const current = now();
      if (current - lastProgress >= limits.progressIntervalMs) {
        options.onProgress?.({ ...statistics, executionTimeMs: current - started });
        lastProgress = current;
      }
    }
    // H-12: OPEN agotada = NO_SOLUTION aunque el reloj alcance el límite justo
    // después; el agotamiento precede al tiempo. La cancelación conserva su
    // precedencia: se comprueba antes, como en interruption().
    if (options.isCancelled?.()) return finish("CANCELLED");
    return finish("NO_SOLUTION");
  } catch (error) {
    return { ...finish("ERROR"), errors: [error instanceof Error ? error.message : String(error)] };
  }
}

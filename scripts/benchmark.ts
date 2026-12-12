/**
 * Benchmark reproducible de MelodyPath (H-08 / P1-07; H-27, segunda
 * auditoría: corrida identificable por commit, sin ceros donde una
 * métrica no aplica).
 *
 * Ejecuta A* y búsqueda de costo uniforme sobre escenarios definidos, con
 * 1 ejecución de calentamiento y 5 repeticiones medidas por escenario y
 * algoritmo. Registra ambiente, tiempos, contadores del motor y métricas
 * musicales calculadas con las funciones del núcleo (validateSolution y
 * secondsPerTick); no inventa métricas.
 *
 * Uso: npm run benchmark
 * Salida: docs/benchmark/benchmark-<fecha-local>.json y .csv, con el SHA
 * de HEAD (y si el árbol estaba limpio) registrados en ambos archivos.
 * Para que la corrida identifique el código medido, ejecútese con el
 * árbol limpio sobre el commit que se quiere medir; README y el reporte
 * LaTeX deben citar ese mismo SHA y los números de esa corrida.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { arch, cpus, platform, release, totalmem, type as osType } from "node:os";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { search } from "../src/core/search/search.js";
import { validateSolution } from "../src/core/search/solution.js";
import { secondsPerTick } from "../src/core/music/rhythm.js";
import type { SearchRequest, SearchResult } from "../src/types/search.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const now = new Date();
const DATE = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
  .map((n, i) => String(n).padStart(i === 0 ? 4 : 2, "0")).join("-");
const WARMUP_RUNS = 1;
const MEASURED_RUNS = 5;

const WEIGHTS = { interval: 1, harmony: 3, repetition: 2, rest: 1 } as const;

function chord(name: string, root: number, pitchClasses: number[], start: number) {
  return { name, root, pitchClasses, start, duration: 32 };
}

interface Scenario {
  id: string;
  description: string;
  expected: string;
  request: SearchRequest;
}

const SCENARIOS: Scenario[] = [
  {
    id: "ref-1-compas",
    description:
      "Referencia de 1 compás (fixtures/fine-reference.json): Do mayor, C, Do4 inicial y Sol4 objetivo, Q=8, duraciones [4,8,16], sin silencios, salto máximo 4, diversidad mínima 3 alturas / 2 duraciones.",
    expected: "SOLVED con costo 10 (equivalente al fixture antiguo de Q=2).",
    request: {
      algorithm: "astar",
      config: {
        ticksPerQuarter: 8, tonic: 0, scale: "major", startPitch: 60, targetPitch: 67,
        minPitch: 60, maxPitch: 72, bars: 1, bpm: 120, allowedDurations: [4, 8, 16],
        progression: [chord("C", 0, [0, 4, 7], 0)],
        allowRests: false, maxInterval: 4, maxRepetitions: 2,
        minDistinctPitches: 3, minDistinctDurations: 2, weights: { ...WEIGHTS },
      },
    },
  },
  {
    id: "ref-4-compases",
    description:
      "Referencia de 4 compases C–Am–F–G: Do mayor, Do4 inicial y Sol4 objetivo, Q=8, duraciones [4,8,16], silencios habilitados, salto máximo 7, diversidad mínima 5 alturas / 2 duraciones.",
    expected: "SOLVED con costo 25 según la ejecución aislada de la auditoría (§17); aquí se registra el costo real de esta corrida.",
    request: {
      algorithm: "astar",
      config: {
        ticksPerQuarter: 8, tonic: 0, scale: "major", startPitch: 60, targetPitch: 67,
        minPitch: 60, maxPitch: 72, bars: 4, bpm: 120, allowedDurations: [4, 8, 16],
        progression: [
          chord("C", 0, [0, 4, 7], 0),
          chord("Am", 9, [9, 0, 4], 32),
          chord("F", 5, [5, 9, 0], 64),
          chord("G", 7, [7, 11, 2], 96),
        ],
        allowRests: true, maxInterval: 7, maxRepetitions: 2,
        minDistinctPitches: 5, minDistinctDurations: 2, weights: { ...WEIGHTS },
      },
    },
  },
  {
    id: "con-silencios-1-compas",
    description:
      "Referencia de 1 compás con silencios habilitados (misma configuración que ref-1-compas, allowRests=true). Comprueba que los silencios no cambian el costo óptimo en este caso y registra su perfil musical.",
    expected: "SOLVED; el costo se registra tal cual salga (no se asume igual a 10).",
    request: {
      algorithm: "astar",
      config: {
        ticksPerQuarter: 8, tonic: 0, scale: "major", startPitch: 60, targetPitch: 67,
        minPitch: 60, maxPitch: 72, bars: 1, bpm: 120, allowedDurations: [4, 8, 16],
        progression: [chord("C", 0, [0, 4, 7], 0)],
        allowRests: true, maxInterval: 4, maxRepetitions: 2,
        minDistinctPitches: 3, minDistinctDurations: 2, weights: { ...WEIGHTS },
      },
    },
  },
  {
    id: "denso-4-compases-limitado",
    description:
      "Caso limitado por presupuesto: 4 compases C–Am–F–G con las cinco figuras [1,2,4,8,16] (fusas incluidas), silencios habilitados, salto máximo 7, diversidad mínima 5 alturas / 3 duraciones y maxExpandedStates=500. Debe terminar por presupuesto, no con solución.",
    expected: "STATE_LIMIT con limitReason=expanded.",
    request: {
      algorithm: "astar",
      config: {
        ticksPerQuarter: 8, tonic: 0, scale: "major", startPitch: 60, targetPitch: 67,
        minPitch: 60, maxPitch: 72, bars: 4, bpm: 120, allowedDurations: [1, 2, 4, 8, 16],
        progression: [
          chord("C", 0, [0, 4, 7], 0),
          chord("Am", 9, [9, 0, 4], 32),
          chord("F", 5, [5, 9, 0], 64),
          chord("G", 7, [7, 11, 2], 96),
        ],
        allowRests: true, maxInterval: 7, maxRepetitions: 2,
        minDistinctPitches: 5, minDistinctDurations: 3, weights: { ...WEIGHTS },
      },
      limits: { maxExpandedStates: 500 },
    },
  },
  {
    id: "frontera-4-compases-limitada",
    description:
      "Caso limitado por frontera: misma configuración que ref-4-compases pero con maxFrontierSize=20. Debe terminar por frontera, no con solución.",
    expected: "FRONTIER_LIMIT con limitReason=frontier.",
    request: {
      algorithm: "astar",
      config: {
        ticksPerQuarter: 8, tonic: 0, scale: "major", startPitch: 60, targetPitch: 67,
        minPitch: 60, maxPitch: 72, bars: 4, bpm: 120, allowedDurations: [4, 8, 16],
        progression: [
          chord("C", 0, [0, 4, 7], 0),
          chord("Am", 9, [9, 0, 4], 32),
          chord("F", 5, [5, 9, 0], 64),
          chord("G", 7, [7, 11, 2], 96),
        ],
        allowRests: true, maxInterval: 7, maxRepetitions: 2,
        minDistinctPitches: 5, minDistinctDurations: 2, weights: { ...WEIGHTS },
      },
      limits: { maxFrontierSize: 20 },
    },
  },
  {
    id: "sin-solucion-salto-cero",
    description:
      "Caso sin solución: 1 compás, salto máximo 0, Do4 inicial y Sol4 objetivo. Con salto cero solo puede repetirse Do4, así que la meta es inalcanzable.",
    expected: "NO_SOLUTION.",
    request: {
      algorithm: "astar",
      config: {
        ticksPerQuarter: 8, tonic: 0, scale: "major", startPitch: 60, targetPitch: 67,
        minPitch: 60, maxPitch: 72, bars: 1, bpm: 120, allowedDurations: [4, 8, 16],
        progression: [chord("C", 0, [0, 4, 7], 0)],
        allowRests: false, maxInterval: 0, maxRepetitions: 2,
        minDistinctPitches: 3, minDistinctDurations: 2, weights: { ...WEIGHTS },
      },
    },
  },
];

const ALGORITHMS = ["astar", "uniform_cost"] as const;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Mediana ignorando null; null si ningún valor aplica (H-27: nunca 0). */
function medianNullable(values: (number | null)[]): number | null {
  const present = values.filter((v): v is number => v !== null);
  return present.length ? median(present) : null;
}

interface MusicalMetrics {
  notes: number | null;
  rests: number | null;
  distinctPitches: number | null;
  distinctDurations: number | null;
  totalSemitones: number | null;
  maxInterval: number | null;
  harmonicCompatibility: number | null;
  densityNotesPerBar: number | null;
  avgNoteDurationTicks: number | null;
  totalDurationSeconds: number | null;
}

function musicalMetrics(result: SearchResult, request: SearchRequest): MusicalMetrics {
  const none: MusicalMetrics = {
    notes: null, rests: null, distinctPitches: null, distinctDurations: null,
    totalSemitones: null, maxInterval: null, harmonicCompatibility: null,
    densityNotesPerBar: null, avgNoteDurationTicks: null, totalDurationSeconds: null,
  };
  if (result.status !== "SOLVED" || !result.melody || !result.validation) return none;
  const melody = result.melody;
  const notes = melody.filter((e) => e.pitch !== null);
  const rests = melody.length - notes.length;
  let totalSemitones = 0;
  let maxInterval = 0;
  let previous: number | null = null;
  for (const event of melody) {
    if (event.pitch === null) continue;
    if (previous !== null) {
      const jump = Math.abs(event.pitch - previous);
      totalSemitones += jump;
      maxInterval = Math.max(maxInterval, jump);
    }
    previous = event.pitch;
  }
  const noteTicks = notes.reduce((sum, e) => sum + e.duration, 0);
  // validateSolution() es la revalidación independiente del núcleo; sus
  // cifras de diversidad y compatibilidad son las que se reportan.
  return {
    notes: notes.length,
    rests,
    distinctPitches: result.validation.distinctPitches,
    distinctDurations: result.validation.distinctDurations,
    totalSemitones,
    maxInterval,
    harmonicCompatibility: result.validation.harmonicCompatibility,
    densityNotesPerBar: notes.length / request.config.bars,
    avgNoteDurationTicks: notes.length ? noteTicks / notes.length : null,
    totalDurationSeconds:
      result.validation.totalDuration * secondsPerTick(request.config.bpm, 8),
  };
}

interface RunRow {
  gitCommit: string | null;
  scenario: string;
  algorithm: string;
  repetition: number;
  status: string;
  limitReason: string | null;
  totalCost: number | null;
  optimal: boolean;
  wallMs: number;
  executionTimeMs: number | null;
  expandedStates: number | null;
  generatedStates: number | null;
  registeredStates: number | null;
  maxFrontierSize: number | null;
  discardedDominated: number | null;
  discardedInvalid: number | null;
  stalePops: number | null;
  notes: number | null;
  rests: number | null;
  distinctPitches: number | null;
  distinctDurations: number | null;
  totalSemitones: number | null;
  maxInterval: number | null;
  harmonicCompatibility: number | null;
  densityNotesPerBar: number | null;
  avgNoteDurationTicks: number | null;
  totalDurationSeconds: number | null;
}

function git(command: string): string | null {
  try {
    return execSync(`git ${command}`, { cwd: ROOT, encoding: "utf8" }).trim();
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  const pkg = JSON.parse(await readFile(join(ROOT, "package.json"), "utf8")) as { version: string };
  const cpuList = cpus();
  const environment = {
    date: DATE,
    node: process.version,
    os: `${osType()} ${release()} (${platform()} ${arch()})`,
    cpuModel: cpuList[0]?.model ?? "desconocido",
    cpuCores: cpuList.length,
    memoryTotalGiB: Math.round((totalmem() / 2 ** 30) * 10) / 10,
    projectVersion: pkg.version,
    gitCommit: git("rev-parse HEAD"),
    gitBranch: git("branch --show-current"),
    gitWorkingTreeClean: git("status --porcelain") === "",
    protocol: {
      warmupRunsPerScenarioAndAlgorithm: WARMUP_RUNS,
      measuredRepetitionsPerScenarioAndAlgorithm: MEASURED_RUNS,
      timing: "performance.now() alrededor de search(); executionTimeMs es la medición interna del motor.",
      note: "Los tiempos son orientativos y dependen de la carga de la máquina; las expansiones, sucesores y costos son deterministas para una misma configuración.",
    },
  };

  const runs: RunRow[] = [];
  for (const scenario of SCENARIOS) {
    for (const algorithm of ALGORITHMS) {
      const request = structuredClone(scenario.request);
      request.algorithm = algorithm;
      for (let rep = 0; rep < WARMUP_RUNS + MEASURED_RUNS; rep++) {
        const measured = rep >= WARMUP_RUNS;
        const start = performance.now();
        const result = search(structuredClone(request));
        const wallMs = performance.now() - start;
        if (!measured) continue;
        const music = musicalMetrics(result, request);
        runs.push({
          gitCommit: environment.gitCommit,
          scenario: scenario.id,
          algorithm,
          repetition: rep - WARMUP_RUNS + 1,
          status: result.status,
          limitReason: result.limitReason ?? null,
          totalCost: result.totalCost,
          optimal: result.optimal,
          wallMs: Math.round(wallMs * 1000) / 1000,
          executionTimeMs: result.statistics
            ? Math.round(result.statistics.executionTimeMs * 1000) / 1000
            : null,
          expandedStates: result.statistics?.expandedStates ?? null,
          generatedStates: result.statistics?.generatedStates ?? null,
          registeredStates: result.statistics?.registeredStates ?? null,
          maxFrontierSize: result.statistics?.maxFrontierSize ?? null,
          discardedDominated: result.statistics?.discardedDominated ?? null,
          discardedInvalid: result.statistics?.discardedInvalid ?? null,
          stalePops: result.statistics?.stalePops ?? null,
          ...music,
        });
      }
      const last = runs.filter((r) => r.scenario === scenario.id && r.algorithm === algorithm);
      const statuses = [...new Set(last.map((r) => r.status))].join(",");
      console.log(
        `${scenario.id} / ${algorithm}: ${statuses}` +
          ` costo=${last[0]?.totalCost ?? "—"}` +
          ` mediana=${median(last.map((r) => r.wallMs)).toFixed(3)} ms` +
          ` expandidos=${medianNullable(last.map((r) => r.expandedStates)) ?? "—"}`,
      );
    }
  }

  const summary = SCENARIOS.flatMap((scenario) =>
    ALGORITHMS.map((algorithm) => {
      const rows = runs.filter((r) => r.scenario === scenario.id && r.algorithm === algorithm);
      const wall = rows.map((r) => r.wallMs);
      // H-27: las métricas que no aplican (sin solución / caso limitado)
      // quedan en null en el resumen, no en 0.
      const num = (key: keyof RunRow) => rows.map((r) => r[key] as number | null);
      return {
        scenario: scenario.id,
        algorithm,
        repetitions: rows.length,
        statuses: [...new Set(rows.map((r) => r.status))],
        limitReasons: [...new Set(rows.map((r) => r.limitReason).filter((x) => x !== null))],
        totalCost: [...new Set(rows.map((r) => r.totalCost))],
        wallMs: { median: median(wall), min: Math.min(...wall), max: Math.max(...wall) },
        expandedStatesMedian: medianNullable(num("expandedStates")),
        generatedStatesMedian: medianNullable(num("generatedStates")),
        registeredStatesMedian: medianNullable(num("registeredStates")),
        maxFrontierSizeMedian: medianNullable(num("maxFrontierSize")),
        notesMedian: medianNullable(num("notes")),
        restsMedian: medianNullable(num("rests")),
        totalSemitonesMedian: medianNullable(num("totalSemitones")),
        harmonicCompatibilityMedian: medianNullable(num("harmonicCompatibility")),
      };
    }),
  );

  const report = {
    title: "MelodyPath — Benchmark reproducible",
    date: DATE,
    environment,
    scenarios: SCENARIOS.map((s) => ({ id: s.id, description: s.description, expected: s.expected })),
    summary,
    runs,
  };

  const outDir = join(ROOT, "docs", "benchmark");
  await mkdir(outDir, { recursive: true });
  const jsonPath = join(outDir, `benchmark-${DATE}.json`);
  await writeFile(jsonPath, JSON.stringify(report, null, 2) + "\n", "utf8");

  const headers: (keyof RunRow)[] = [
    "gitCommit", "scenario", "algorithm", "repetition", "status", "limitReason", "totalCost", "optimal",
    "wallMs", "executionTimeMs", "expandedStates", "generatedStates", "registeredStates",
    "maxFrontierSize", "discardedDominated", "discardedInvalid", "stalePops", "notes", "rests",
    "distinctPitches", "distinctDurations", "totalSemitones", "maxInterval",
    "harmonicCompatibility", "densityNotesPerBar", "avgNoteDurationTicks", "totalDurationSeconds",
  ];
  const csv = [
    headers.join(","),
    ...runs.map((r) => headers.map((h) => (r[h] === null ? "" : String(r[h]))).join(",")),
  ].join("\n") + "\n";
  const csvPath = join(outDir, `benchmark-${DATE}.csv`);
  await writeFile(csvPath, csv, "utf8");

  console.log(`\nEscrito: ${jsonPath}`);
  console.log(`Escrito: ${csvPath}`);
}

await main();

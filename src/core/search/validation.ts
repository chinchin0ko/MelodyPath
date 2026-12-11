import { getScaleNotes } from "../music/model.js";
import type { SearchLimits, SearchRequest } from "../../types/search.js";

export const DEFAULT_SEARCH_LIMITS: SearchLimits = {
  maxExecutionTimeMs: 5000,
  maxExpandedStates: 100000,
  maxGeneratedStates: 500000,
  maxFrontierSize: 100000,
  maxRegisteredStates: 200000,
  progressIntervalMs: 100,
};

const object = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const integer = (x: unknown, min: number, max = Number.MAX_SAFE_INTEGER): x is number =>
  typeof x === "number" && Number.isSafeInteger(x) && x >= min && x <= max;
const finite = (x: unknown, min: number): x is number => typeof x === "number" && Number.isFinite(x) && x >= min;

export function validateRequest(input: unknown): string[] {
  const errors: string[] = [];
  const check = (ok: boolean, message: string) => { if (!ok) errors.push(message); };
  if (!object(input)) return ["La solicitud debe ser un objeto JSON."];
  check(input.algorithm === "astar" || input.algorithm === "uniform_cost", "algorithm debe ser astar o uniform_cost.");
  if (input.limits !== undefined) {
    if (!object(input.limits)) errors.push("limits debe ser un objeto.");
    else for (const [key, value] of Object.entries(input.limits)) {
      check(Object.hasOwn(DEFAULT_SEARCH_LIMITS, key) && integer(value, 1), `Límite inválido: ${key}.`);
    }
  }
  const c = input.config;
  if (!object(c)) return [...errors, "config debe ser un objeto."];
  check(integer(c.tonic, 0, 11), "tonic debe ser una clase 0..11.");
  check(c.scale === "major" || c.scale === "minor", "Escala desconocida.");
  for (const key of ["minPitch", "maxPitch", "startPitch", "targetPitch"]) {
    check(integer(c[key], 0, 127), `${key} debe ser MIDI entero 0..127.`);
  }
  check(integer(c.bars, 1, 4), "Se admiten de uno a cuatro compases.");
  check(finite(c.bpm, 0) && c.bpm > 0, "bpm debe ser finito y positivo.");
  check(typeof c.allowRests === "boolean", "allowRests debe ser booleano.");
  check(integer(c.maxInterval, 0), "maxInterval debe ser entero no negativo.");
  check(integer(c.maxRepetitions, 1), "maxRepetitions debe ser entero positivo.");
  check(integer(c.minDistinctPitches, 1), "minDistinctPitches debe ser entero positivo.");
  check(integer(c.minDistinctDurations, 1), "minDistinctDurations debe ser entero positivo.");
  check(c.ticksPerQuarter === undefined || c.ticksPerQuarter === 2 || c.ticksPerQuarter === 8,
    "ticksPerQuarter debe ser 2 (formato anterior) u 8 (fusas).");
  const resolution = c.ticksPerQuarter === 8 ? 8 : 2;
  const barTicks = resolution * 4;
  const supportedDurations = resolution === 8 ? [1, 2, 4, 8, 16] : [1, 2, 4];
  const durations = c.allowedDurations;
  const validDurations = Array.isArray(durations) && durations.length > 0 &&
    durations.every(d => supportedDurations.includes(d)) && new Set(durations).size === durations.length;
  check(validDurations, `allowedDurations debe ser un subconjunto no vacío, sin duplicados, de [${supportedDurations.join(",")}].`);
  if (validDurations && integer(c.minDistinctDurations, 1)) {
    check(c.minDistinctDurations <= durations.length, "Diversidad de duraciones superior a la disponible.");
  }
  if (integer(c.tonic, 0, 11) && (c.scale === "major" || c.scale === "minor") &&
      integer(c.minPitch, 0, 127) && integer(c.maxPitch, 0, 127)) {
    check(c.minPitch <= c.maxPitch, "Rango invertido.");
    const pitches = getScaleNotes(c.tonic, c.scale, c.minPitch, c.maxPitch);
    check(pitches.length > 0 && pitches.length <= 8, "Core v0.1 admite de una a ocho alturas disponibles.");
    check(typeof c.startPitch === "number" && pitches.includes(c.startPitch), "Nota inicial fuera de escala o rango.");
    check(typeof c.targetPitch === "number" && pitches.includes(c.targetPitch), "Nota objetivo fuera de escala o rango.");
    if (integer(c.minDistinctPitches, 1)) check(c.minDistinctPitches <= pitches.length, "Diversidad de alturas superior a la disponible.");
  }
  if (!object(c.weights)) errors.push("weights debe ser un objeto.");
  else {
    for (const key of ["interval", "harmony", "repetition", "rest"]) {
      check(finite(c.weights[key], 0), `Peso inválido: ${key}.`);
    }
    const w = c.weights;
    if ([w.interval, w.harmony, w.repetition, w.rest].every(v => finite(v, 0))) {
      check(Number.isFinite((4 * barTicks) * (1 + 127 * Number(w.interval) + 2 * Number(w.harmony) + Number(w.repetition) + 4 * Number(w.rest))),
        "Los pesos pueden desbordar el costo acumulado.");
    }
  }
  if (!Array.isArray(c.progression) || c.progression.length !== c.bars) errors.push("Debe existir un acorde por compás.");
  else c.progression.forEach((chord: unknown, index: number) => {
    if (!object(chord)) { errors.push(`Acorde ${index} inválido.`); return; }
    check(typeof chord.name === "string" && chord.name.trim().length > 0, "El acorde requiere una etiqueta name.");
    check(chord.start === barTicks * index && chord.duration === barTicks, "El acorde debe cubrir exactamente su compás.");
    const pcs = chord.pitchClasses;
    if (!integer(chord.root, 0, 11) || !Array.isArray(pcs) || pcs.length !== 3 ||
        !pcs.every(pc => integer(pc, 0, 11)) || new Set(pcs).size !== 3) {
      errors.push("Raíz o clases de tríada inválidas.");
    } else {
      const root = chord.root;
      const intervals = pcs.map(pc => (pc - root + 12) % 12).sort((a, b) => a - b).join(",");
      check(["0,4,7", "0,3,7", "0,3,6"].includes(intervals), "Solo se admiten tríadas mayores, menores o disminuidas.");
    }
  });
  return errors;
}

export function normalizeRequest(input: SearchRequest): SearchRequest & { limits: SearchLimits } {
  const copy = structuredClone(input);
  copy.config.allowedDurations.sort((a, b) => a - b);
  return { ...copy, limits: { ...DEFAULT_SEARCH_LIMITS, ...copy.limits } };
}

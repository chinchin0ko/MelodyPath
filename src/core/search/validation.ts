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

/** Tempo admitido (H-03): el mismo rango 40–240 BPM del audio (AudioEngine.setBpm) y de la interfaz. */
export const MIN_BPM = 40;
export const MAX_BPM = 240;

/** Dominio de pesos (H-02): 0–100 en pasos de 0.5. */
export const MIN_WEIGHT = 0;
export const MAX_WEIGHT = 100;
export const WEIGHT_STEP = 0.5;

/**
 * Máximos operativos de los presupuestos (H-10). No son límites algorítmicos:
 * una búsqueda que alcanza un presupuesto fijado por el usuario sigue
 * informando STATE_LIMIT / FRONTIER_LIMIT / TIME_LIMIT con optimal:false;
 * nunca se presenta una búsqueda truncada como óptima.
 *
 * Justificación: picos observados en la auditoría (§17, cuatro compases):
 * A* frontera máxima 9.420 y 10.465 estados registrados; costo uniforme
 * 36.529 de frontera, 47.786 registrados, 18.238 expandidos y 324.279
 * generados. Los máximos son ≥20× esos picos (frontera 27×, registrados
 * 42×, expandidos 55×, generados 31×), así que ninguna búsqueda realista
 * queda truncada por ellos; solo rechazan valores absurdos (p. ej. 2^53)
 * que harían crecer OPEN y bestG —y con ellos la memoria del Worker— sin
 * control. El tiempo se acota a 60 s por ejecución en el Worker.
 */
export const MAX_SEARCH_LIMITS: SearchLimits = {
  maxExecutionTimeMs: 60_000,
  maxExpandedStates: 1_000_000,
  maxGeneratedStates: 10_000_000,
  maxFrontierSize: 1_000_000,
  maxRegisteredStates: 2_000_000,
  progressIntervalMs: 60_000,
};

const object = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const integer = (x: unknown, min: number, max = Number.MAX_SAFE_INTEGER): x is number =>
  typeof x === "number" && Number.isSafeInteger(x) && x >= min && x <= max;
const validWeight = (x: unknown): x is number =>
  typeof x === "number" && Number.isFinite(x) && x >= MIN_WEIGHT && x <= MAX_WEIGHT &&
  Number.isInteger(x * 2);

export function validateRequest(input: unknown): string[] {
  const errors: string[] = [];
  const check = (ok: boolean, message: string) => { if (!ok) errors.push(message); };
  if (!object(input)) return ["La solicitud debe ser un objeto JSON."];
  check(input.algorithm === "astar" || input.algorithm === "uniform_cost", "algorithm debe ser astar o uniform_cost.");
  if (input.limits !== undefined) {
    if (!object(input.limits)) errors.push("limits debe ser un objeto.");
    else for (const [key, value] of Object.entries(input.limits)) {
      const max = key in MAX_SEARCH_LIMITS ? MAX_SEARCH_LIMITS[key as keyof SearchLimits] : undefined;
      check(max !== undefined && integer(value, 1, max), `Límite inválido: ${key} (1..${max}).`);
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
  check(typeof c.bpm === "number" && Number.isFinite(c.bpm) && c.bpm >= MIN_BPM && c.bpm <= MAX_BPM,
    `bpm debe estar entre ${MIN_BPM} y ${MAX_BPM} (igual que audio e interfaz).`);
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
    check(pitches.length > 0 && pitches.length <= 8, "Core v0.3.0 (E2) admite de una a ocho alturas disponibles.");
    check(typeof c.startPitch === "number" && pitches.includes(c.startPitch), "Nota inicial fuera de escala o rango.");
    check(typeof c.targetPitch === "number" && pitches.includes(c.targetPitch), "Nota objetivo fuera de escala o rango.");
    if (integer(c.minDistinctPitches, 1)) check(c.minDistinctPitches <= pitches.length, "Diversidad de alturas superior a la disponible.");
  }
  if (!object(c.weights)) errors.push("weights debe ser un objeto.");
  else {
    for (const key of ["interval", "harmony", "repetition", "rest"]) {
      check(validWeight(c.weights[key]), `Peso inválido: ${key} (0–100 en pasos de 0.5).`);
    }
    const w = c.weights;
    if ([w.interval, w.harmony, w.repetition, w.rest].every(validWeight)) {
      // Cota exacta en unidades escaladas (×8, ver COST_SCALE en model.ts):
      // como máximo 4·barTicks eventos (duración mínima 1 tick) y por evento
      // base 8 + intervalo 8·100·127 + armonía 8·100·2 + repetición 8·100 +
      // silencio 8·100·16·2/2 = 116808; el total queda muy por debajo de 2^53,
      // así que g, f y las prioridades son enteros seguros. Si el dominio de
      // pesos se ampliara, esta comprobación lo detectaría.
      const maxEvents = 4 * barTicks;
      const maxPerEventScaled = 8 + 8 * 100 * 127 + 8 * 100 * 2 + 8 * 100 + 8 * 100 * 16;
      check(Number.isSafeInteger(maxEvents * maxPerEventScaled),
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

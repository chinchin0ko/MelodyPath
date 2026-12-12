import { ticksPerBar } from "../music/rhythm.js";
import { getScaleNotes } from "../music/model.js";
import { createModel } from "../search/model.js";
import { validateRequest } from "../search/validation.js";
import { validateSolution } from "../search/solution.js";
import type {
  CostBreakdown, MusicalEvent, SearchConfig, SearchRequest, SearchResult, SolutionValidation,
} from "../../types/search.js";

// Modelo de proyecto versionado (E3, H-05 / P1-03 y P1-04).
// Referencias: especificación v1.1 §12.3–12.5; auditoría §24 (H-05), §26 y §29.
// Regla central: la certificación de optimalidad nunca se acepta de una bandera
// del archivo. Solo vale la melodía generada en esta sesión por el buscador
// (createProject) o una re-verificación que vuelva a ejecutar la búsqueda
// (certifyProject, en el coordinador). Al importar, optimalityVerified
// siempre se reinicia a false.
// (H-18): la procedencia se guarda aparte en `originalVerifiedInSession`:
// true solo si el original se generó o se verificó contra el óptimo en esta sesión.
// restoreOriginal solo re-certifica cuando ese marcador es true; un
// original importado, diga lo que diga su bandera `optimal`, jamas se
// certifica al restaurar sin una búsqueda de verificación previa.

export type ProjectOrigin = "generated" | "edited";

export type MelodyWarningCode =
  | "out-of-scale" | "out-of-range" | "off-chord" | "large-interval"
  | "excess-repetition" | "start-changed" | "target-changed"
  | "low-pitch-diversity" | "low-duration-diversity" | "unlisted-duration"
  | "rest-not-allowed" | "rest-at-edge";

export interface MelodyWarning {
  code: MelodyWarningCode;
  /** Índice del evento afectado; null para advertencias globales (diversidad). */
  eventIndex: number | null;
  message: string;
}

export interface MelodyProject {
  kind: "melodypath-project";
  version: 1;
  name: string;
  algorithm: SearchRequest["algorithm"];
  config: SearchConfig;
  limits?: SearchRequest["limits"];
  /** Resultado original de la búsqueda, si existe. Copia de referencia: no se edita. */
  original: SearchResult | null;
  /** Melodía de trabajo editable. */
  melody: MusicalEvent[];
  origin: ProjectOrigin;
  /**
   * true solo cuando esta sesión generó la melodía con el buscador
   * (createProject) o cuando una re-verificación volvió a ejecutar la
   * búsqueda y confirmó la optimalidad. Al importar un archivo siempre
   * es false.
   */
  optimalityVerified: boolean;
  /**
   * Procedencia de la certificacion (H-18): true solo cuando el resultado
   * original de ESTA sesion salio del buscador con optimal=true
   * (createProject), o su validez y costo se verificaron contra el óptimo
   * (certifyProject). Nunca se lee de un archivo
   * (parseProject siempre lo pone en false) y no se guarda en el JSON
   * (serializeProject lo omite). Es lo que permite que restoreOriginal
   * recupere la certificacion de un original verificado en sesion sin
   * certificar un original importado sin una búsqueda de verificación previa.
   */
  originalVerifiedInSession: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectStatus {
  /** Revalidación independiente (validateSolution); null si hay errores estructurales. */
  validation: SolutionValidation | null;
  /** Advertencias musicales (v1.1 §12.3): nunca bloquean la reproducción. */
  warnings: MelodyWarning[];
  /** Certificación de optimalidad recalculada, nunca leída de una bandera del archivo. */
  certifiedOptimal: boolean;
  /** Desglose de costo recalculado con la función original; null si hay errores estructurales. */
  cost: { breakdown: CostBreakdown[]; total: number } | null;
}

const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);

const sameEvent = (a: MusicalEvent, b: MusicalEvent): boolean =>
  a.pitch === b.pitch && a.start === b.start && a.duration === b.duration && a.velocity === b.velocity;

const sameMelody = (a: MusicalEvent[], b: MusicalEvent[]): boolean =>
  a.length === b.length && a.every((e, i) => sameEvent(e, b[i]!));

// ---------------------------------------------------------------------------
// Validación estructural (bloqueos de v1.1 §12.3): la línea temporal debe estar
// cubierta por completo, sin superposiciones, huecos ni cruces de compás.
// ---------------------------------------------------------------------------
export function validateEventsStructural(events: unknown, config: SearchConfig): string[] {
  const errors: string[] = [];
  const barTicks = ticksPerBar(config);
  const total = config.bars * barTicks;
  if (!Array.isArray(events) || events.length === 0) {
    return ["La melodía debe ser una lista no vacía de eventos."];
  }
  let time = 0;
  for (let i = 0; i < events.length; i++) {
    const e = events[i] as Partial<MusicalEvent>;
    if (!isObject(e)) { errors.push(`Evento ${i}: debe ser un objeto.`); continue; }
    const okPitch = e.pitch === null || (typeof e.pitch === "number" && Number.isInteger(e.pitch) && e.pitch >= 0 && e.pitch <= 127);
    const okStart = typeof e.start === "number" && Number.isInteger(e.start) && e.start >= 0;
    const okDuration = typeof e.duration === "number" && Number.isInteger(e.duration) && e.duration > 0;
    const okVelocity = typeof e.velocity === "number" && Number.isInteger(e.velocity) && e.velocity >= 0 && e.velocity <= 127;
    if (!okPitch) errors.push(`Evento ${i}: altura no entera o fuera de 0..127.`);
    if (!okStart) errors.push(`Evento ${i}: inicio negativo o no entero.`);
    if (!okDuration) errors.push(`Evento ${i}: duración no positiva o no entera.`);
    if (!okVelocity) errors.push(`Evento ${i}: intensidad no entera o fuera de 0..127.`);
    if (!okStart || !okDuration) continue;
    if (typeof e.start !== "number" || typeof e.duration !== "number") continue;
    if (e.start !== time) {
      errors.push(`Evento ${i}: empieza en ${e.start} pero la línea temporal va por ${time} (superposición o hueco).`);
    }
    if (e.start % barTicks + e.duration > barTicks) {
      errors.push(`Evento ${i}: cruza el límite de compás.`);
    }
    if (e.start + e.duration > total) {
      errors.push(`Evento ${i}: rebasa la duración del proyecto (${total} ticks).`);
    }
    time = Math.max(time, e.start + e.duration);
  }
  if (errors.length === 0 && time !== total) {
    errors.push(`La duración total (${time} ticks) no cubre el proyecto (${total} ticks).`);
  }
  return errors;
}

// ---------------------------------------------------------------------------
// Advertencias musicales (v1.1 §12.3). Se permiten para experimentar; nunca
// bloquean la reproducción ni la edición. El silencio reinicia el contador
// de repeticiones pero conserva la última altura (v1.1 §12.3 / auditoría §28:
// S' = (t+d, p, 0, V, D)).
// ---------------------------------------------------------------------------
export function analyzeMelody(events: MusicalEvent[], config: SearchConfig): MelodyWarning[] {
  const warnings: MelodyWarning[] = [];
  const barTicks = ticksPerBar(config);
  const pitches = getScaleNotes(config.tonic, config.scale, config.minPitch, config.maxPitch);
  const warn = (code: MelodyWarningCode, eventIndex: number | null, message: string) =>
    warnings.push({ code, eventIndex, message });
  const firstNote = events.findIndex(e => e.pitch !== null);
  const lastNote = events.map(e => e.pitch !== null).lastIndexOf(true);
  let lastPitch: number | null = null;
  let repetitions = 0;
  const usedPitches = new Set<number>();
  const usedDurations = new Set<number>();
  events.forEach((event, index) => {
    if (event.pitch === null) {
      if (!config.allowRests) warn("rest-not-allowed", index, "La configuración no permite silencios.");
      if (index === 0 || index === events.length - 1) {
        warn("rest-at-edge", index, "Silencio al inicio o al final de la melodía.");
      }
      repetitions = 0; // El silencio reinicia el contador; lastPitch se conserva.
      return;
    }
    if (!pitches.includes(event.pitch)) {
      warn("out-of-scale", index, `La nota ${event.pitch} está fuera de la escala.`);
    }
    if (event.pitch < config.minPitch || event.pitch > config.maxPitch) {
      warn("out-of-range", index, `La nota ${event.pitch} está fuera del rango de búsqueda (${config.minPitch}–${config.maxPitch}).`);
    }
    const chord = config.progression[Math.floor(event.start / barTicks)];
    if (chord && !chord.pitchClasses.includes(event.pitch % 12)) {
      warn("off-chord", index, `La nota ${event.pitch} es ajena al acorde ${chord.name}; puede funcionar como tensión o nota de paso.`);
    }
    if (lastPitch !== null && Math.abs(event.pitch - lastPitch) > config.maxInterval) {
      warn("large-interval", index, `Salto de ${Math.abs(event.pitch - lastPitch)} semitonos, mayor que el máximo ${config.maxInterval}.`);
    }
    repetitions = lastPitch === event.pitch ? repetitions + 1 : 1;
    if (repetitions > config.maxRepetitions) {
      warn("excess-repetition", index, `La altura ${event.pitch} se repite ${repetitions} veces seguidas (máximo ${config.maxRepetitions}).`);
    }
    if (index === firstNote && event.pitch !== config.startPitch) {
      warn("start-changed", index, `La nota inicial es ${event.pitch}, distinta de la configurada (${config.startPitch}).`);
    }
    if (index === lastNote && event.pitch !== config.targetPitch) {
      warn("target-changed", index, `La nota final es ${event.pitch}, distinta del objetivo (${config.targetPitch}).`);
    }
    if (!config.allowedDurations.includes(event.duration)) {
      warn("unlisted-duration", index, `Duración de ${event.duration} ticks no incluida en las figuras de búsqueda.`);
    }
    lastPitch = event.pitch;
    usedPitches.add(event.pitch);
    usedDurations.add(event.duration);
  });
  if (usedPitches.size < config.minDistinctPitches) {
    warn("low-pitch-diversity", null, `Solo ${usedPitches.size} alturas distintas (mínimo ${config.minDistinctPitches}).`);
  }
  if (usedDurations.size < config.minDistinctDurations) {
    warn("low-duration-diversity", null, `Solo ${usedDurations.size} duraciones distintas (mínimo ${config.minDistinctDurations}).`);
  }
  return warnings;
}

// ---------------------------------------------------------------------------
// Costo recalculado con la función original del modelo (v1.1 §12.4). No debe
// confundirse con el costo de una solución válida si la melodía incumple
// restricciones: projectStatus lo acompaña de validation y warnings.
// ---------------------------------------------------------------------------
export function recomputeCost(events: MusicalEvent[], config: SearchConfig): { breakdown: CostBreakdown[]; total: number } | null {
  if (validateEventsStructural(events, config).length > 0) return null;
  const model = createModel(config);
  let time = 0;
  let lastPitch: number | null = null;
  let repetitions = 0;
  const breakdown: CostBreakdown[] = [];
  for (const event of events) {
    const state = { time, lastPitch, repetitions, pitchMask: 0, durationMask: 0 };
    breakdown.push(model.cost(state, { pitch: event.pitch, duration: event.duration }));
    if (event.pitch === null) repetitions = 0;
    else { repetitions = lastPitch === event.pitch ? repetitions + 1 : 1; lastPitch = event.pitch; }
    time += event.duration;
  }
  return { breakdown, total: breakdown.reduce((sum, b) => sum + b.total, 0) };
}

// ---------------------------------------------------------------------------
// Creación y estado del proyecto.
// ---------------------------------------------------------------------------
export function createProject(request: SearchRequest, result: SearchResult, name = "Sin título"): MelodyProject {
  if (result.status !== "SOLVED" || !result.melody) {
    throw new Error("Solo se puede crear un proyecto a partir de una búsqueda resuelta (SOLVED).");
  }
  const now = new Date().toISOString();
  return {
    kind: "melodypath-project",
    version: 1,
    name,
    algorithm: request.algorithm,
    config: structuredClone(request.config),
    limits: request.limits ? structuredClone(request.limits) : undefined,
    original: structuredClone(result),
    melody: structuredClone(result.melody),
    origin: "generated",
    optimalityVerified: result.optimal === true,
    originalVerifiedInSession: result.optimal === true,
    createdAt: now,
    updatedAt: now,
  };
}

export function createEmptyProject(config: SearchConfig, algorithm: SearchRequest["algorithm"], name = "Sin título"): MelodyProject {
  const now = new Date().toISOString();
  const barTicks = ticksPerBar(config);
  const melody: MusicalEvent[] = [{ pitch: null, start: 0, duration: config.bars * barTicks, velocity: 90 }];
  return {
    kind: "melodypath-project",
    version: 1,
    name,
    algorithm,
    config: structuredClone(config),
    original: null,
    melody,
    origin: "edited",
    optimalityVerified: false,
    originalVerifiedInSession: false,
    createdAt: now,
    updatedAt: now,
  };
}

/** Devuelve una copia con una melodía editada: origen "edited", sin certificación. */
export function withMelody(project: MelodyProject, melody: MusicalEvent[]): MelodyProject {
  return {
    ...project,
    config: structuredClone(project.config),
    original: project.original ? structuredClone(project.original) : null,
    melody: structuredClone(melody),
    origin: "edited",
    optimalityVerified: false,
    originalVerifiedInSession: project.originalVerifiedInSession,
    updatedAt: new Date().toISOString(),
  };
}

/** Certifica por validez y costo exacto, conservando melodía y original histórico. */
export function certifyProject(project: MelodyProject, result: SearchResult): MelodyProject {
  const status = projectStatus(project);
  if (result.status !== "SOLVED" || !result.optimal || !result.melody ||
      !status.validation?.allConstraintsSatisfied || status.cost?.total !== result.totalCost) {
    throw new Error("La melodía no tiene el costo óptimo de una búsqueda resuelta (SOLVED).");
  }
  const original = project.original;
  const originalVerified = !!original?.melody &&
    validateSolution(original.melody, project.config).allConstraintsSatisfied &&
    recomputeCost(original.melody, project.config)?.total === result.totalCost;
  return {
    ...project,
    optimalityVerified: true,
    originalVerifiedInSession: originalVerified,
    updatedAt: new Date().toISOString(),
  };
}

/** Restaura la melodía original. Solo recupera la certificación si el
 * original fue verificado en ESTA sesión (originalVerifiedInSession):
 * un original importado nunca se certifica por la bandera `optimal` del
 * archivo (H-18). */
export function restoreOriginal(project: MelodyProject): MelodyProject {
  if (!project.original?.melody) throw new Error("Este proyecto no tiene un resultado original que restaurar.");
  return {
    ...project,
    config: structuredClone(project.config),
    original: structuredClone(project.original),
    melody: structuredClone(project.original.melody),
    origin: "generated",
    optimalityVerified: project.originalVerifiedInSession,
    updatedAt: new Date().toISOString(),
  };
}

export function projectStatus(project: MelodyProject): ProjectStatus {
  const structural = validateEventsStructural(project.melody, project.config);
  const validation = structural.length === 0 ? validateSolution(project.melody, project.config) : null;
  const warnings = structural.length === 0 ? analyzeMelody(project.melody, project.config) : [];
  const cost = recomputeCost(project.melody, project.config);
  const certifiedOptimal = project.optimalityVerified === true &&
    validation?.allConstraintsSatisfied === true;
  return { validation, warnings, certifiedOptimal, cost };
}

// ---------------------------------------------------------------------------
// Persistencia JSON versionada (v1.1 §12.5; auditoría §26).
// ---------------------------------------------------------------------------
export function serializeProject(project: MelodyProject): string {
  // H-18: el marcador de verificación en sesión no se guarda: al importar,
  // parseProject lo reinicia a false y una bandera en el archivo no debe
  // poder reactivarlo.
  const { originalVerifiedInSession: _soloSesion, ...stored } = project;
  return JSON.stringify(stored, null, 2);
}

export type ParseProjectResult = { project: MelodyProject } | { errors: string[] };

/**
 * Importa y valida un proyecto. Rechaza archivos inválidos o manipulados con
 * errores claros. Nunca confía en banderas del archivo: la certificación de
 * optimalidad se reinicia (optimalityVerified = false) y el origen se corrige
 * a "edited" si la melodía de trabajo difiere del resultado original.
 */
export function parseProject(input: unknown): ParseProjectResult {
  const errors: string[] = [];
  if (!isObject(input)) return { errors: ["El archivo no contiene un objeto JSON de proyecto."] };
  if (input.kind !== "melodypath-project") {
    return { errors: ["El archivo no es un proyecto MelodyPath (kind distinto de melodypath-project)."] };
  }
  if (input.version !== 1) {
    return { errors: [`Versión de esquema no compatible: ${String(input.version)} (se esperaba 1).`] };
  }
  const algorithm = input.algorithm;
  if (algorithm !== "astar" && algorithm !== "uniform_cost") {
    errors.push("algorithm debe ser astar o uniform_cost.");
  }
  if (!isObject(input.config)) errors.push("config debe ser un objeto.");
  if (input.limits !== undefined && !isObject(input.limits)) errors.push("limits debe ser un objeto.");
  const requestErrors = isObject(input.config) && (algorithm === "astar" || algorithm === "uniform_cost")
    ? validateRequest({ algorithm, config: input.config as unknown as SearchConfig, limits: isObject(input.limits) ? input.limits as SearchRequest["limits"] : undefined })
    : [];
  errors.push(...requestErrors.map(e => `Configuración inválida: ${e}`));
  if (errors.length > 0) return { errors };

  const config = input.config as SearchConfig;
  let original: SearchResult | null = null;
  if (input.original !== null && input.original !== undefined) {
    if (!isObject(input.original)) {
      errors.push("original debe ser null o un objeto de resultado de búsqueda.");
    } else {
      const orig = input.original;
      // Un proyecto solo puede tener como original una búsqueda resuelta.
      // Los contadores externos son históricos no verificables: se descartan.
      if (orig.status !== "SOLVED") errors.push("original.status debe ser SOLVED.");
      if (typeof orig.totalCost !== "number" || !Number.isFinite(orig.totalCost) || orig.totalCost < 0) {
        errors.push("original.totalCost debe ser un número finito no negativo.");
      }
      const structural = validateEventsStructural(orig.melody, config);
      if (structural.length > 0) errors.push(`Melodía original inválida: ${structural[0]}`);
      if (errors.length === 0) {
        const melody = structuredClone(orig.melody) as MusicalEvent[];
        const cost = recomputeCost(melody, config)!;
        original = {
          status: "SOLVED", algorithm: algorithm as SearchRequest["algorithm"],
          ticksPerQuarter: config.ticksPerQuarter ?? 2,
          optimal: orig.optimal === true, melody, totalCost: cost.total,
          costBreakdown: cost.breakdown, validation: validateSolution(melody, config), statistics: null,
        };
      }
    }
  }
  if (errors.length > 0) return { errors };

  const structural = validateEventsStructural(input.melody, config);
  if (structural.length > 0) {
    return { errors: structural.map(e => `Melodía de trabajo inválida: ${e}`) };
  }
  const melody = structuredClone(input.melody) as MusicalEvent[];
  const originalMelody = original?.status === "SOLVED" ? original.melody : null;
  const storedOrigin = input.origin === "generated" || input.origin === "edited" ? input.origin : "edited";
  // Corrección de procedencia: una melodía distinta del original es editada,
  // diga lo que diga el archivo.
  const origin: ProjectOrigin = storedOrigin === "generated" && originalMelody !== null && sameMelody(melody, originalMelody)
    ? "generated"
    : "edited";
  const now = new Date().toISOString();
  const text = (v: unknown): string | undefined => typeof v === "string" && v.length > 0 ? v : undefined;
  const project: MelodyProject = {
    kind: "melodypath-project",
    version: 1,
    name: text(input.name) ?? "Sin título",
    algorithm: algorithm as SearchRequest["algorithm"],
    config: structuredClone(config),
    limits: isObject(input.limits) ? structuredClone(input.limits) as SearchRequest["limits"] : undefined,
    original,
    melody,
    origin,
    // Nunca se certifica una melodía importada por una bandera del archivo.
    optimalityVerified: false,
    originalVerifiedInSession: false,
    createdAt: text(input.createdAt) ?? now,
    updatedAt: now,
  };
  return { project };
}

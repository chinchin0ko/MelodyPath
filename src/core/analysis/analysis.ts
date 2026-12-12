/**
 * Análisis didáctico de la melodía (H-01 / RF-12, RF-13, RNF-04; H-19).
 *
 * Este módulo es DESCRIPTIVO e independiente de las ponderaciones del
 * motor de búsqueda: no recibe pesos (alpha, beta, ...) ni importa
 * `core/search`. Los semitonos, intervalos, grados y funciones armónicas
 * se calculan solo a partir de las notas, la tonalidad/escala y el acorde
 * activo. El costo ponderado de A* se presenta por separado en la UI y
 * nunca se usa para explicar por qué se eligió una nota: A* decide por
 * el costo GLOBAL acumulado de toda la melodía, no por el costo local
 * de una transición.
 *
 * H-19: la escritura y los intervalos son sensibles a la tonalidad
 * (`core/music/spelling.ts`): la letra de cada altura se deduce de su
 * grado en la escala vigente, no de una tabla fija con sostenidos. Así,
 * en Fa mayor La→Si♭ es una segunda menor (no un unísono aumentado) y
 * en Do menor Mi♭ se escribe "Mi♭" (no "Re♯").
 *
 * Una nota ajena al acorde NO se describe automáticamente como
 * incorrecta: puede ser nota de paso, bordadura o tensión que se
 * resuelve después. Pero una nota de paso o una bordadura solo se
 * atribuyen cuando sus extremos pertenecen al acorde; en caso contrario
 * se usa lenguaje condicionado ("podría funcionar como...").
 */

import { SCALES } from "../music/model.js";
import { letterPositionFor, noteNameFor, tonicNameFor } from "../music/spelling.js";
import { durationName, TICKS_PER_BAR, TICKS_PER_QUARTER } from "../music/rhythm.js";
import type { Chord, MusicalEvent } from "../../types/search.js";

/** Tabla con sostenidos; se conserva solo por compatibilidad. El análisis usa `noteNameFor` (sensible a la tonalidad). */
export const NOTE_NAMES = ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];
/** Nombre de una altura en la tonalidad/escala vigentes (por defecto, Do mayor con sostenidos). */
export const noteName = (pitch: number, tonic = 0, scale: ScaleKind = "major"): string => noteNameFor(pitch, tonic, scale);

export type ScaleKind = "major" | "minor";

export interface AnalysisContext {
  /** Tónica de la tonalidad, como clase de altura (0 = Do, ...). */
  tonic: number;
  scale: ScaleKind;
  /** Acorde activo en el momento de la nota analizada. */
  chord: Chord | null;
  /** Ticks por negra; por defecto 8 (resolución fina). */
  ticksPerQuarter?: number;
  /** Ticks por compás; por defecto 32. */
  ticksPerBar?: number;
}

export interface MelodyAnalysisContext extends Omit<AnalysisContext, "chord"> {
  /** Progresión completa; el acorde activo se deduce del inicio de cada evento. */
  progression: Chord[];
  /** Número de compases (para el contexto rítmico). */
  bars: number;
}

export type IntervalDirection = "ascendente" | "descendente" | "igual";

export interface IntervalInfo {
  /** Semitonos SIN ponderar (valor absoluto del salto). */
  semitones: number;
  direction: IntervalDirection;
  /** Nombre del intervalo, p. ej. "tercera mayor", "quinta justa". */
  name: string;
  /** Número diatónico (2 = segunda, 3 = tercera, ...). */
  number: number;
}

export interface RhythmicContext {
  bar: number;
  beat: number;
  /** Tiempo fuerte (1 o 3 en 4/4). */
  strongBeat: boolean;
  durationLabel: string;
  beats: number;
}

export type MelodicRole = "nota de paso" | "bordadura" | "resolución" | "tensión" | "nota estructural" | null;

export interface NoteAnalysis {
  index: number;
  pitch: number | null;
  name: string;
  start: number;
  duration: number;
  isRest: boolean;
  /** null en la primera nota (no hay nota anterior) o en silencios. */
  interval: IntervalInfo | null;
  /** Grado tonal (1-7) o null si la altura no pertenece a la escala. */
  scaleDegree: number | null;
  degreeRoman: string | null;
  /** Nombre del grado, p. ej. "sensible" o "subtónica". null si está fuera de la escala. */
  degreeName: string | null;
  inScale: boolean;
  /** Función dentro del acorde, p. ej. "tercera mayor del acorde". null si no es tono del acorde. */
  chordRole: string | null;
  inChord: boolean;
  /** Descripción de la pertenencia armónica. */
  harmonicMembership: string;
  /** Recurso melódico detectado (nota de paso, bordadura, ...). */
  melodicRole: MelodicRole;
  rhythmic: RhythmicContext;
  /** Explicación contextual en texto claro. */
  explanation: string;
}

const ORDINALS = ["unísono", "segunda", "tercera", "cuarta", "quinta", "sexta", "séptima", "octava",
  "novena", "décima", "undécima", "duodécima", "decimotercera", "decimocuarta", "decimoquinta"];
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
/** Semitonos del intervalo simple mayor/justo (1..7) en la escala mayor. */
const MAJOR_SEMITONES = [0, 2, 4, 5, 7, 9, 11];
/**
 * Nombre de cada grado según la escala: el VII mayor es sensible, pero
 * en la menor natural el VII es subtónica (está un tono entero bajo la
 * tónica; la sensible sería el VII alterado, p. ej. Sol♯ en La menor).
 */
const DEGREE_NAMES: Record<ScaleKind, string[]> = {
  major: ["", "tónica", "supertónica", "mediante", "subdominante", "dominante", "submediante", "sensible"],
  minor: ["", "tónica", "supertónica", "mediante", "subdominante", "dominante", "submediante", "subtónica"],
};

/** Nombre del grado (1-7) en la escala vigente. */
export function degreeName(scaleDegree: number, scale: ScaleKind): string {
  return DEGREE_NAMES[scale][scaleDegree] ?? "";
}

/**
 * Intervalo entre dos alturas, identificado por la letra/grado en la
 * tonalidad/escala vigentes (H-19): sin ese contexto se usa Do mayor,
 * que conserva la escritura con sostenidos de siempre.
 */
export function intervalBetween(from: number, to: number, tonic = 0, scale: ScaleKind = "major"): IntervalInfo {
  const diff = to - from;
  const semitones = Math.abs(diff);
  const direction: IntervalDirection = diff > 0 ? "ascendente" : diff < 0 ? "descendente" : "igual";
  if (diff === 0) return { semitones: 0, direction, name: "unísono", number: 1 };
  const steps = Math.abs(letterPositionFor(to, tonic, scale) - letterPositionFor(from, tonic, scale));
  const number = steps + 1;
  const simple = ((number - 1) % 7) + 1;
  const expected = MAJOR_SEMITONES[simple - 1] + 12 * Math.floor((number - 1) / 7);
  const delta = semitones - expected;
  const perfect = simple === 1 || simple === 4 || simple === 5;
  let quality: string;
  if (perfect) quality = delta === 0 ? "justa" : delta === 1 ? "aumentada" : delta === -1 ? "disminuida" : delta > 1 ? "doblemente aumentada" : "doblemente disminuida";
  else quality = delta === 0 ? "mayor" : delta === -1 ? "menor" : delta === 1 ? "aumentada" : delta === -2 ? "disminuida" : delta > 1 ? "doblemente aumentada" : "doblemente disminuida";
  // El unísono es masculino: "unísono aumentado", no "unísono aumentada".
  if (number === 1) quality = quality.replace("aumentada", "aumentado").replace("disminuida", "disminuido");
  const ordinal = ORDINALS[number - 1] ?? `${number}ª`;
  return { semitones, direction, name: `${ordinal} ${quality}`, number };
}

/**
 * Función de una altura dentro de una tríada (o séptima).
 * Solo devuelve una función si la altura pertenece REALMENTE al acorde
 * (H-19): una nota ajena al acorde no tiene función armónica, aunque su
 * distancia a la raíz coincida con la de un tono del acorde (p. ej. Mi
 * natural sobre Cm no es "tercera mayor del acorde").
 */
export function chordRoleOf(pitch: number, chord: Chord): string | null {
  if (!chord.pitchClasses.includes(pitch % 12)) return null;
  const rel = (pitch % 12 - chord.root + 12) % 12;
  switch (rel) {
    case 0: return "tónica del acorde";
    case 3: return "tercera menor del acorde";
    case 4: return "tercera mayor del acorde";
    case 5: return "cuarta del acorde";
    case 6: return "quinta disminuida del acorde";
    case 7: return "quinta del acorde";
    case 10: return "séptima menor del acorde";
    case 11: return "séptima mayor del acorde";
    default: return null;
  }
}

/** Acorde activo en un instante (ticks) dentro de una progresión. */
export function chordAt(progression: Chord[], start: number): Chord | null {
  if (progression.length === 0) return null;
  const found = progression.find(c => start >= c.start && start < c.start + c.duration);
  if (found) return found;
  // Fuera de rango: el último acorde cuyo inicio ya pasó, o el primero.
  let last: Chord | null = null;
  for (const c of progression) if (c.start <= start) last = c;
  return last ?? progression[0];
}

function rhythmicContext(event: MusicalEvent, ctx: AnalysisContext): RhythmicContext {
  const quarter = ctx.ticksPerQuarter ?? TICKS_PER_QUARTER;
  const barTicks = ctx.ticksPerBar ?? TICKS_PER_BAR;
  const bar = Math.floor(event.start / barTicks) + 1;
  const beat = Math.floor((event.start % barTicks) / quarter) + 1;
  return {
    bar,
    beat,
    strongBeat: (event.start % barTicks) % (2 * quarter) === 0,
    durationLabel: durationName(event.duration, quarter),
    beats: event.duration / quarter,
  };
}

/**
 * Analiza UNA nota (o silencio) con su contexto.
 * @param event Evento a analizar.
 * @param previous Altura de la nota anterior (null si es la primera nota; los silencios no cuentan como altura).
 * @param next Siguiente evento con altura (null si no hay), para detectar notas de paso y bordaduras.
 */
export function analyzeNote(
  event: MusicalEvent,
  previous: number | null,
  next: MusicalEvent | null,
  ctx: AnalysisContext,
  index = 0,
): NoteAnalysis {
  const rhythmic = rhythmicContext(event, ctx);
  const chordName = ctx.chord ? ctx.chord.name : "sin acorde";

  if (event.pitch === null) {
    return {
      index, pitch: null, name: "Silencio", start: event.start, duration: event.duration, isRest: true,
      interval: null, scaleDegree: null, degreeRoman: null, degreeName: null, inScale: false, chordRole: null, inChord: false,
      harmonicMembership: "silencio: no es una altura, no pertenece ni deja de pertenecer al acorde",
      melodicRole: null, rhythmic,
      explanation: `Silencio de ${rhythmic.durationLabel.toLowerCase()} (${rhythmic.beats} ${rhythmic.beats === 1 ? "tiempo" : "tiempos"}) en el compás ${rhythmic.bar}, tiempo ${rhythmic.beat}. ` +
        `Interrumpe la línea melódica pero no la rompe: la siguiente nota se relaciona con la última altura sonada.`,
    };
  }

  const pitch = event.pitch;
  const name = noteName(pitch, ctx.tonic, ctx.scale);
  const interval = previous === null ? null : intervalBetween(previous, pitch, ctx.tonic, ctx.scale);
  const scaleClasses = SCALES[ctx.scale].map(i => (ctx.tonic + i) % 12);
  const degreeIndex = scaleClasses.indexOf(pitch % 12);
  const inScale = degreeIndex >= 0;
  const scaleDegree = inScale ? degreeIndex + 1 : null;
  const degreeRoman = scaleDegree === null ? null : ROMAN[scaleDegree - 1];
  const degreeNameValue = scaleDegree === null ? null : degreeName(scaleDegree, ctx.scale);
  const inChord = ctx.chord ? ctx.chord.pitchClasses.includes(pitch % 12) : false;
  const chordRole = ctx.chord ? chordRoleOf(pitch, ctx.chord) : null;
  const harmonicMembership = inChord
    ? "pertenece al acorde"
    : inScale
      ? "pertenece a la escala, pero no al acorde"
      : "ajena a la escala y al acorde";

  // Recurso melódico: nota de paso, bordadura, resolución o tensión.
  // Una nota de paso o una bordadura solo se atribuyen si sus extremos
  // pertenecen al acorde activo (H-19): una nota ajena entre dos notas
  // también ajenas no es una nota de paso entre tonos del acorde.
  // (Los extremos se juzgan con el acorde activo en esta nota; si la
  // progresión cambia justo aquí, la clasificación es aproximada.)
  let melodicRole: MelodicRole = null;
  const nextPitch = next?.pitch ?? null;
  const prevInChord = previous !== null && ctx.chord ? ctx.chord.pitchClasses.includes(previous % 12) : null;
  const nextInChord = nextPitch !== null && ctx.chord ? ctx.chord.pitchClasses.includes(nextPitch % 12) : null;
  if (previous !== null && nextPitch !== null && !inChord) {
    const d1 = pitch - previous;
    const d2 = nextPitch - pitch;
    if (prevInChord === true && nextInChord === true && d1 !== 0 && d2 !== 0 && Math.sign(d1) === Math.sign(d2) && Math.abs(d1) <= 2 && Math.abs(d2) <= 2) {
      melodicRole = "nota de paso";
    } else if (prevInChord === true && previous === nextPitch && Math.abs(d1) >= 1 && Math.abs(d1) <= 2) {
      melodicRole = "bordadura";
    }
  }
  if (melodicRole === null) {
    if (!inChord) melodicRole = "tensión";
    else if (prevInChord === false && previous !== null && Math.abs(pitch - previous) <= 2) melodicRole = "resolución";
    else if (inChord) melodicRole = "nota estructural";
  }

  // Explicación contextual en texto claro.
  const parts: string[] = [];
  if (interval === null) {
    parts.push(`${name} abre la melodía (primera nota; no hay intervalo previo que describir).`);
  } else if (interval.direction === "igual") {
    parts.push(`${name} repite la altura anterior (unísono, 0 semitonos).`);
  } else {
    const prevName = noteName(previous as number, ctx.tonic, ctx.scale);
    parts.push(`${name} forma una ${interval.name} ${interval.direction} desde ${prevName} (${interval.semitones} semitonos).`);
  }
  const keyName = `${tonicNameFor(ctx.tonic, ctx.scale)} ${ctx.scale === "major" ? "mayor" : "menor"}`;
  if (scaleDegree !== null) {
    parts.push(`Es el grado ${degreeRoman} (${degreeNameValue}) de ${keyName}.`);
  } else {
    parts.push(`No pertenece a la escala de ${keyName}: es una nota cromática.`);
  }
  if (inChord && chordRole) {
    parts.push(`Sobre el acorde ${chordName} es la ${chordRole}; pertenece al acorde.`);
  } else if (ctx.chord) {
    parts.push(`Sobre el acorde ${chordName} es una nota ajena al acorde (${harmonicMembership}). Que no pertenezca al acorde no la hace incorrecta: ` +
      (melodicRole === "nota de paso" ? "funciona como nota de paso entre dos tonos del acorde." :
        melodicRole === "bordadura" ? "funciona como bordadura: se aleja un paso de un tono del acorde y vuelve a él." :
        melodicRole === "tensión" ? "podría funcionar como tensión que pide resolverse en un tono del acorde." :
          "podría funcionar como nota de paso, bordadura o tensión que se resuelve después."));
  }
  if (melodicRole === "nota de paso") parts.push("Recurso melódico: nota de paso (une dos tonos del acorde por grados conjuntos en la misma dirección).");
  if (melodicRole === "bordadura") parts.push("Recurso melódico: bordadura (se aleja un paso de un tono del acorde y regresa a él).");
  if (melodicRole === "resolución") parts.push("Resuelve por grado conjunto la tensión de la nota anterior, llegando a un tono del acorde.");
  parts.push(`Contexto rítmico: compás ${rhythmic.bar}, tiempo ${rhythmic.beat} (${rhythmic.strongBeat ? "tiempo fuerte" : "tiempo débil"}), ${rhythmic.durationLabel.toLowerCase()} de ${rhythmic.beats} ${rhythmic.beats === 1 ? "tiempo" : "tiempos"}.`);

  return {
    index, pitch, name, start: event.start, duration: event.duration, isRest: false,
    interval, scaleDegree, degreeRoman, degreeName: degreeNameValue, inScale, chordRole, inChord, harmonicMembership,
    melodicRole, rhythmic, explanation: parts.join(" "),
  };
}

/** Analiza una melodía completa, nota por nota, con su acorde activo en cada momento. */
export function analyzeMelodyNotes(melody: MusicalEvent[], ctx: MelodyAnalysisContext): NoteAnalysis[] {
  let previous: number | null = null;
  return melody.map((event, i) => {
    const next = melody.slice(i + 1).find(e => e.pitch !== null) ?? null;
    const analysis = analyzeNote(event, previous, next, { ...ctx, chord: chordAt(ctx.progression, event.start) }, i);
    if (event.pitch !== null) previous = event.pitch;
    return analysis;
  });
}

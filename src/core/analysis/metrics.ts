/**
 * Métricas musicales explícitas de una melodía (H-04 / RF-15).
 *
 * Función independiente `analyzeMelody()`: no depende de los pesos ni
 * del motor de búsqueda. Todos los intervalos se cuentan en semitonos
 * SIN ponderar; los silencios no interrumpen el cómputo del recorrido
 * melódico (el salto entre dos notas con un silencio entre medias
 * sigue siendo el salto que escucha el oyente).
 */

import { TICKS_PER_BAR, TICKS_PER_QUARTER } from "../music/rhythm.js";
import type { Chord, MusicalEvent } from "../../types/search.js";
import { chordAt } from "./analysis.js";

export interface MelodyMetricsContext {
  /** Progresión para la compatibilidad armónica (opcional). */
  progression?: Chord[];
  /** Número de compases; por defecto, la longitud de la progresión (mínimo 1). */
  bars?: number;
  ticksPerQuarter?: number;
  ticksPerBar?: number;
}

export interface MelodyMetrics {
  totalEvents: number;
  totalNotes: number;
  totalRests: number;
  distinctPitches: number;
  distinctDurations: number;
  /** Suma de los saltos entre notas consecutivas, en semitonos SIN ponderar. */
  totalSemitones: number;
  /** Salto máximo real entre dos notas consecutivas, en semitonos (0 si hay menos de 2 notas). */
  maxInterval: number;
  /** Ámbito melódico: altura máxima menos mínima, en semitonos (0 si hay menos de 2 alturas). */
  rangeSemitones: number;
  /** Notas (sin contar silencios) por compás. */
  notesPerBar: number[];
  /** Densidad media: notas por compás. */
  averageNotesPerBar: number;
  /** Duración media de las notas, en ticks. */
  averageDurationTicks: number;
  /** Duración media de las notas, en tiempos. */
  averageDurationBeats: number;
  /** Duración total de la melodía, en ticks. */
  totalDurationTicks: number;
  /**
   * Fracción de notas que pertenecen al acorde activo en su momento
   * (0-1). null si no hay notas o no hay progresión.
   */
  harmonicCompatibility: number | null;
}

const EMPTY: MelodyMetrics = {
  totalEvents: 0, totalNotes: 0, totalRests: 0, distinctPitches: 0, distinctDurations: 0,
  totalSemitones: 0, maxInterval: 0, rangeSemitones: 0, notesPerBar: [], averageNotesPerBar: 0,
  averageDurationTicks: 0, averageDurationBeats: 0, totalDurationTicks: 0, harmonicCompatibility: null,
};

export function analyzeMelody(melody: MusicalEvent[], ctx: MelodyMetricsContext = {}): MelodyMetrics {
  const quarter = ctx.ticksPerQuarter ?? TICKS_PER_QUARTER;
  const barTicks = ctx.ticksPerBar ?? TICKS_PER_BAR;
  const bars = Math.max(1, ctx.bars ?? ctx.progression?.length ?? 1);
  const notesPerBar = Array.from({ length: bars }, () => 0);
  const pitches = new Set<number>();
  const durations = new Set<number>();
  let totalNotes = 0;
  let totalRests = 0;
  let totalSemitones = 0;
  let maxInterval = 0;
  let minPitch = Number.POSITIVE_INFINITY;
  let maxPitch = Number.NEGATIVE_INFINITY;
  let durationSum = 0;
  let totalDurationTicks = 0;
  let inChord = 0;

  let previousPitch: number | null = null;
  for (const event of melody) {
    totalDurationTicks += event.duration;
    if (event.pitch === null) {
      totalRests++;
      continue;
    }
    totalNotes++;
    pitches.add(event.pitch);
    durations.add(event.duration);
    durationSum += event.duration;
    minPitch = Math.min(minPitch, event.pitch);
    maxPitch = Math.max(maxPitch, event.pitch);
    const barIndex = Math.floor(event.start / barTicks);
    if (barIndex >= 0 && barIndex < bars) notesPerBar[barIndex]++;
    if (previousPitch !== null) {
      const jump = Math.abs(event.pitch - previousPitch);
      totalSemitones += jump;
      maxInterval = Math.max(maxInterval, jump);
    }
    previousPitch = event.pitch;
    if (ctx.progression) {
      const chord = chordAt(ctx.progression, event.start);
      if (chord && chord.pitchClasses.includes(event.pitch % 12)) inChord++;
    }
  }

  return {
    totalEvents: melody.length,
    totalNotes,
    totalRests,
    distinctPitches: pitches.size,
    distinctDurations: durations.size,
    totalSemitones,
    maxInterval,
    rangeSemitones: totalNotes >= 2 ? maxPitch - minPitch : 0,
    notesPerBar,
    averageNotesPerBar: totalNotes / bars,
    averageDurationTicks: totalNotes > 0 ? durationSum / totalNotes : 0,
    averageDurationBeats: totalNotes > 0 ? durationSum / totalNotes / quarter : 0,
    totalDurationTicks,
    harmonicCompatibility: totalNotes > 0 && ctx.progression ? inChord / totalNotes : null,
  };
}

export { EMPTY as EMPTY_METRICS };

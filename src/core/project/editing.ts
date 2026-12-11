import { ticksPerBar } from "../music/rhythm.js";
import { validateEventsStructural } from "./project.js";
import type { MusicalEvent, SearchConfig } from "../../types/search.js";

// Operaciones de edición manual (E3, H-05 / P1-03; v1.1 §12.3).
// Todas son puras: devuelven una melodía nueva o un bloqueo con explicación.
// Reglas:
// - Advertencias musicales (fuera de escala, salto grande, repetición...)
//   NUNCA bloquean: se calculan aparte con analyzeMelody.
// - Bloqueos estructurales: superposición, inicio/duración inválidos,
//   cruces de compás, rebasar la duración total.
// - La línea temporal queda siempre cubierta: al mover, acortar o eliminar,
//   los huecos se representan con silencios explícitos, separados en los
//   límites de compás (v1.1 §12.3). No se generan ligaduras ni se corrige
//   automáticamente la altura del usuario.

export type EditResult = { ok: true; melody: MusicalEvent[] } | { ok: false; error: string };

export type EditOperation =
  | { type: "move"; index: number; newStart: number }
  | { type: "pitch"; index: number; pitch: number }
  | { type: "duration"; index: number; duration: number }
  | { type: "delete"; index: number }
  | { type: "split-rest"; index: number; firstDuration: number };

const REST_VELOCITY = 90; // Igual que los eventos generados por el buscador.

/** Silencios explícitos que cubren [start, start+duration), partidos en los límites de compás. */
export function restsForSpan(start: number, duration: number, barTicks: number): MusicalEvent[] {
  const rests: MusicalEvent[] = [];
  let t = start;
  let remaining = duration;
  while (remaining > 0) {
    const d = Math.min(remaining, barTicks - (t % barTicks));
    rests.push({ pitch: null, start: t, duration: d, velocity: REST_VELOCITY });
    t += d;
    remaining -= d;
  }
  return rests;
}

/**
 * Sustituye los eventos que cubren exactamente [start, start+duration) por
 * `replacement`. Falla si el tramo corta un evento por la mitad.
 */
function replaceSpan(events: MusicalEvent[], start: number, duration: number, replacement: MusicalEvent[]): EditResult {
  const end = start + duration;
  const overlapped = events.filter(e => e.start < end && e.start + e.duration > start);
  if (overlapped.length === 0) return { ok: false, error: `Ningún evento cubre el tramo ${start}–${end}.` };
  if (overlapped.some(e => e.start < start || e.start + e.duration > end)) {
    return { ok: false, error: `El tramo ${start}–${end} corta un evento por la mitad.` };
  }
  const kept = events.filter(e => !(e.start < end && e.start + e.duration > start));
  return { ok: true, melody: [...kept, ...replacement].sort((a, b) => a.start - b.start) };
}

function checkResult(melody: MusicalEvent[], config: SearchConfig): EditResult {
  const errors = validateEventsStructural(melody, config);
  if (errors.length > 0) return { ok: false, error: `La edición dejaría la melodía inválida: ${errors[0]}` };
  return { ok: true, melody };
}

function eventAt(events: MusicalEvent[], index: number): MusicalEvent | null {
  return index >= 0 && index < events.length ? events[index]! : null;
}

/** Mover un evento a otro inicio. El destino debe estar libre (solo silencios). */
export function moveEvent(events: MusicalEvent[], index: number, newStart: number, config: SearchConfig): EditResult {
  const event = eventAt(events, index);
  if (!event) return { ok: false, error: `No hay evento en la posición ${index}.` };
  const barTicks = ticksPerBar(config);
  const total = config.bars * barTicks;
  if (!Number.isInteger(newStart) || newStart < 0) {
    return { ok: false, error: "El inicio debe ser un entero no negativo (ticks)." };
  }
  if (newStart + event.duration > total) {
    return { ok: false, error: `El evento rebasaría la duración del proyecto (${total} ticks).` };
  }
  if (newStart % barTicks + event.duration > barTicks) {
    return { ok: false, error: "El evento cruzaría el límite de compás." };
  }
  if (newStart === event.start) return { ok: true, melody: [...events] };
  // 1) El hueco que deja se rellena con silencios explícitos.
  const vacated = replaceSpan(events, event.start, event.duration, restsForSpan(event.start, event.duration, barTicks));
  if (!vacated.ok) return vacated;
  // 2) El destino debe estar cubierto solo por silencios.
  const end = newStart + event.duration;
  const clash = vacated.melody.find(e => e.start < end && e.start + e.duration > newStart && e.pitch !== null);
  if (clash) {
    return { ok: false, error: `El destino se superpone con la nota ${clash.pitch} (inicio ${clash.start}).` };
  }
  const moved = replaceSpan(vacated.melody, newStart, event.duration, [{ ...event, start: newStart }]);
  if (!moved.ok) return moved;
  return checkResult(moved.melody, config);
}

/** Cambiar la altura de una nota. Fuera de escala se permite (advertencia, no bloqueo). */
export function changePitch(events: MusicalEvent[], index: number, pitch: number, config: SearchConfig): EditResult {
  const event = eventAt(events, index);
  if (!event) return { ok: false, error: `No hay evento en la posición ${index}.` };
  if (event.pitch === null) return { ok: false, error: "El evento seleccionado es un silencio: no tiene altura que cambiar." };
  if (!Number.isInteger(pitch) || pitch < 0 || pitch > 127) {
    return { ok: false, error: "La altura debe ser un MIDI entero entre 0 y 127." };
  }
  const melody = events.map((e, i) => (i === index ? { ...e, pitch } : e));
  return checkResult(melody, config);
}

/** Cambiar la duración. Acortar deja un silencio; alargar solo puede comer silencios. */
export function changeDuration(events: MusicalEvent[], index: number, duration: number, config: SearchConfig): EditResult {
  const event = eventAt(events, index);
  if (!event) return { ok: false, error: `No hay evento en la posición ${index}.` };
  const barTicks = ticksPerBar(config);
  const total = config.bars * barTicks;
  if (!Number.isInteger(duration) || duration <= 0) {
    return { ok: false, error: "La duración debe ser un entero positivo (ticks)." };
  }
  if (event.start + duration > total) {
    return { ok: false, error: `La duración rebasaría el proyecto (${total} ticks).` };
  }
  if (event.start % barTicks + duration > barTicks) {
    return { ok: false, error: "La duración cruzaría el límite de compás." };
  }
  if (duration === event.duration) return { ok: true, melody: [...events] };
  if (duration < event.duration) {
    const replacement = [
      { ...event, duration },
      ...restsForSpan(event.start + duration, event.duration - duration, barTicks),
    ];
    const result = replaceSpan(events, event.start, event.duration, replacement);
    if (!result.ok) return result;
    return checkResult(result.melody, config);
  }
  const end = event.start + duration;
  const clash = events.find(e => e.start >= event.start + event.duration && e.start < end && e.pitch !== null);
  if (clash) {
    return { ok: false, error: `Alargar chocaría con la nota ${clash.pitch} (inicio ${clash.start}).` };
  }
  const result = replaceSpan(events, event.start, duration, [{ ...event, duration }]);
  if (!result.ok) return result;
  return checkResult(result.melody, config);
}

/** Eliminar una nota: su hueco se representa con silencios explícitos. */
export function deleteEvent(events: MusicalEvent[], index: number, config: SearchConfig): EditResult {
  const event = eventAt(events, index);
  if (!event) return { ok: false, error: `No hay evento en la posición ${index}.` };
  if (event.pitch === null) return { ok: false, error: "El evento seleccionado ya es un silencio." };
  const barTicks = ticksPerBar(config);
  const result = replaceSpan(events, event.start, event.duration, restsForSpan(event.start, event.duration, barTicks));
  if (!result.ok) return result;
  return checkResult(result.melody, config);
}

/** Insertar un silencio dentro de una nota: nota (firstDuration) + silencio (resto). */
export function splitWithRest(events: MusicalEvent[], index: number, firstDuration: number, config: SearchConfig): EditResult {
  const event = eventAt(events, index);
  if (!event) return { ok: false, error: `No hay evento en la posición ${index}.` };
  if (event.pitch === null) return { ok: false, error: "El evento seleccionado ya es un silencio." };
  if (!Number.isInteger(firstDuration) || firstDuration <= 0 || firstDuration >= event.duration) {
    return { ok: false, error: `La primera parte debe durar entre 1 y ${event.duration - 1} ticks.` };
  }
  const barTicks = ticksPerBar(config);
  const replacement = [
    { ...event, duration: firstDuration },
    ...restsForSpan(event.start + firstDuration, event.duration - firstDuration, barTicks),
  ];
  const result = replaceSpan(events, event.start, event.duration, replacement);
  if (!result.ok) return result;
  return checkResult(result.melody, config);
}

/** Aplica una operación de edición del panel. */
export function applyEdit(events: MusicalEvent[], op: EditOperation, config: SearchConfig): EditResult {
  switch (op.type) {
    case "move": return moveEvent(events, op.index, op.newStart, config);
    case "pitch": return changePitch(events, op.index, op.pitch, config);
    case "duration": return changeDuration(events, op.index, op.duration, config);
    case "delete": return deleteEvent(events, op.index, config);
    case "split-rest": return splitWithRest(events, op.index, op.firstDuration, config);
  }
}

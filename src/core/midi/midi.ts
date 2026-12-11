import { ticksPerQuarter } from "../music/rhythm.js";
import { playbackEvents } from "../../audio/timeline.js";
import type { MusicalEvent, SearchConfig } from "../../types/search.js";

// Exportación MIDI (RF-20, P3-01; v1.1: opcional posterior).
//
// Archivo MIDI estándar (SMF) formato 1, sin dependencias externas y sin
// React ni audio: el módulo solo transforma melodía + configuración en
// bytes. Resolución (PPQ) 480: cada tick de MelodyPath son 480/Q ticks
// MIDI (60 con Q=8, 240 con Q=2), así que todas las duraciones son exactas.
//
// Pistas: 0 = director (tempo y compás 4/4), 1 = melodía (canal 0, piano),
// 2 = acompañamiento (canal 1, a partir de playbackEvents, si la
// configuración trae progresión y includeHarmony no es false). Los
// silencios no generan eventos: son ausencia de nota, como en la partitura.
// En el mismo tick, los note-off van antes que los note-on para que una
// misma altura pueda reatacarse sin notas colgadas.

export const MIDI_TICKS_PER_QUARTER = 480;

export interface MidiExportOptions {
  /** Incluir la pista de acompañamiento (por defecto true). */
  includeHarmony?: boolean;
}

interface MidiEvent {
  tick: number;
  order: number; // 0 = note-off, 1 = note-on / program change
  bytes: number[];
}

function vlq(value: number): number[] {
  if (!Number.isInteger(value) || value < 0) throw new Error("El valor VLQ debe ser un entero no negativo.");
  const bytes = [value & 0x7f];
  let rest = value >> 7;
  while (rest > 0) { bytes.unshift((rest & 0x7f) | 0x80); rest >>= 7; }
  return bytes;
}

function u16(value: number): number[] { return [(value >> 8) & 0xff, value & 0xff]; }
function u32(value: number): number[] {
  return [(value >> 24) & 0xff, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}
function ascii(text: string): number[] { return [...text].map(c => c.charCodeAt(0) & 0x7f); }

function buildTrack(events: MidiEvent[]): number[] {
  const sorted = [...events].sort((a, b) => a.tick - b.tick || a.order - b.order);
  const bytes: number[] = [];
  let lastTick = 0;
  for (const event of sorted) {
    bytes.push(...vlq(event.tick - lastTick), ...event.bytes);
    lastTick = event.tick;
  }
  bytes.push(...vlq(0), 0xff, 0x2f, 0x00); // End of track.
  return bytes;
}

function trackChunk(events: MidiEvent[]): number[] {
  const data = buildTrack(events);
  return [...ascii("MTrk"), ...u32(data.length), ...data];
}

export function melodyToMidi(
  melody: MusicalEvent[],
  config: Pick<SearchConfig, "bpm" | "progression" | "ticksPerQuarter">,
  options: MidiExportOptions = {},
): Uint8Array<ArrayBuffer> {
  if (melody.length === 0) throw new Error("No hay melodía que exportar.");
  if (!Number.isFinite(config.bpm) || config.bpm <= 0) throw new Error("El tempo debe ser un BPM positivo y finito.");
  const scale = MIDI_TICKS_PER_QUARTER / ticksPerQuarter(config);
  const microsecondsPerQuarter = Math.round(60_000_000 / config.bpm);

  const conductor: MidiEvent[] = [
    { tick: 0, order: 1, bytes: [0xff, 0x03, 0x0a, ...ascii("MelodyPath")] },
    { tick: 0, order: 1, bytes: [0xff, 0x51, 0x03,
      (microsecondsPerQuarter >> 16) & 0xff, (microsecondsPerQuarter >> 8) & 0xff, microsecondsPerQuarter & 0xff] },
    { tick: 0, order: 1, bytes: [0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08] }, // 4/4
  ];

  const melodyEvents: MidiEvent[] = [
    { tick: 0, order: 1, bytes: [0xff, 0x03, 0x06, ...ascii("Melody")] },
    { tick: 0, order: 1, bytes: [0xc0, 0x00] }, // Program change: piano acústico.
  ];
  for (const event of melody) {
    if (event.pitch === null) continue;
    const on = Math.round(event.start * scale);
    const off = Math.round((event.start + event.duration) * scale);
    melodyEvents.push(
      { tick: on, order: 1, bytes: [0x90, event.pitch, event.velocity] },
      { tick: off, order: 0, bytes: [0x80, event.pitch, 0x00] },
    );
  }

  const chunks = [
    ...ascii("MThd"), ...u32(6), ...u16(1),
    ...u16(options.includeHarmony === false ? 2 : 3), ...u16(MIDI_TICKS_PER_QUARTER),
    ...trackChunk(conductor),
    ...trackChunk(melodyEvents),
  ];
  if (options.includeHarmony !== false) {
    const harmonyEvents: MidiEvent[] = [
      { tick: 0, order: 1, bytes: [0xff, 0x03, 0x07, ...ascii("Harmony")] },
      { tick: 0, order: 1, bytes: [0xc1, 0x00] },
    ];
    for (const event of playbackEvents(melody, config.progression)) {
      if (event.track !== "harmony" || event.pitch === null) continue;
      const on = Math.round(event.start * scale);
      const off = Math.round((event.start + event.duration) * scale);
      harmonyEvents.push(
        { tick: on, order: 1, bytes: [0x91, event.pitch, event.velocity] },
        { tick: off, order: 0, bytes: [0x81, event.pitch, 0x00] },
      );
    }
    chunks.push(...trackChunk(harmonyEvents));
  }
  return new Uint8Array(chunks);
}

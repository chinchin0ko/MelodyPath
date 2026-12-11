import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { MusicalEvent, SearchRequest } from "../src/types/search.js";
import { search } from "../src/core/search/search.js";
import { melodyToMidi, MIDI_TICKS_PER_QUARTER } from "../src/core/midi/midi.js";

// Parser mínimo e independiente del exportador: solo entiende la cabecera,
// los metaeventos, program change y note on/off (sin running status, que el
// exportador no usa). Sirve para comprobar que el .mid es válido.

interface ParsedNote { channel: number; pitch: number; onTick: number; offTick: number; velocity: number }
interface ParsedTrack { name: string | null; notes: ParsedNote[]; tempo: number | null }

function readVlq(bytes: number[], pos: number): [number, number] {
  let value = 0;
  let i = pos;
  for (;;) {
    const b = bytes[i++]!;
    value = (value << 7) | (b & 0x7f);
    if (!(b & 0x80)) break;
  }
  return [value, i];
}

function parseMidi(bytes: Uint8Array) {
  const b = [...bytes];
  expect(String.fromCharCode(...b.slice(0, 4))).toBe("MThd");
  const length = (b[4]! << 24) | (b[5]! << 16) | (b[6]! << 8) | b[7]!;
  expect(length).toBe(6);
  const format = (b[8]! << 8) | b[9]!;
  const ntracks = (b[10]! << 8) | b[11]!;
  const division = (b[12]! << 8) | b[13]!;
  let pos = 14;
  const tracks: ParsedTrack[] = [];
  for (let t = 0; t < ntracks; t++) {
    expect(String.fromCharCode(...b.slice(pos, pos + 4))).toBe("MTrk");
    const chunkLength = (b[pos + 4]! << 24) | (b[pos + 5]! << 16) | (b[pos + 6]! << 8) | b[pos + 7]!;
    pos += 8;
    const end = pos + chunkLength;
    const track: ParsedTrack = { name: null, notes: [], tempo: null };
    const open = new Map<string, ParsedNote>();
    let tick = 0;
    let sawEnd = false;
    while (pos < end) {
      const [delta, next] = readVlq(b, pos);
      pos = next;
      tick += delta;
      const status = b[pos++]!;
      if (status === 0xff) {
        const type = b[pos++]!;
        const [len, after] = readVlq(b, pos);
        pos = after;
        const data = b.slice(pos, pos + len);
        pos += len;
        if (type === 0x03) track.name = String.fromCharCode(...data);
        if (type === 0x51) track.tempo = (data[0]! << 16) | (data[1]! << 8) | data[2]!;
        if (type === 0x2f) sawEnd = true;
      } else if ((status & 0xf0) === 0x90 || (status & 0xf0) === 0x80) {
        const channel = status & 0x0f;
        const pitch = b[pos++]!;
        const velocity = b[pos++]!;
        const key = `${channel}:${pitch}`;
        if ((status & 0xf0) === 0x90 && velocity > 0) {
          open.set(key, { channel, pitch, onTick: tick, offTick: -1, velocity });
        } else {
          const note = open.get(key);
          expect(note).toBeDefined();
          note!.offTick = tick;
          track.notes.push(note!);
          open.delete(key);
        }
      } else if ((status & 0xf0) === 0xc0) {
        pos++; // Program change: un byte de programa.
      } else {
        throw new Error(`Evento MIDI no esperado: 0x${status.toString(16)}`);
      }
    }
    expect(sawEnd).toBe(true);
    expect(open.size).toBe(0); // Sin notas colgadas.
    expect(pos).toBe(end);
    tracks.push(track);
  }
  expect(pos).toBe(b.length);
  return { format, ntracks, division, tracks };
}

const fine = (): SearchRequest =>
  JSON.parse(readFileSync(new URL("../fixtures/fine-reference.json", import.meta.url), "utf8"));
const legacy = (): SearchRequest =>
  JSON.parse(readFileSync(new URL("../fixtures/core-reference.json", import.meta.url), "utf8"));

describe("exportación MIDI (RF-20, P3-01)", () => {
  it("exporta la referencia (Q=8) con tempo 120, melodía y acompañamiento", () => {
    const request = fine();
    const result = search(request);
    expect(result.totalCost).toBe(10);
    const parsed = parseMidi(melodyToMidi(result.melody!, request.config));
    expect(parsed.format).toBe(1);
    expect(parsed.ntracks).toBe(3);
    expect(parsed.division).toBe(MIDI_TICKS_PER_QUARTER);
    expect(parsed.tracks[0]!.tempo).toBe(500_000); // 120 BPM.
    const melody = parsed.tracks[1]!;
    expect(melody.name).toBe("Melody");
    expect(melody.notes).toEqual([
      { channel: 0, pitch: 60, onTick: 0, offTick: 480, velocity: 90 },
      { channel: 0, pitch: 64, onTick: 480, offTick: 960, velocity: 90 },
      { channel: 0, pitch: 67, onTick: 960, offTick: 1920, velocity: 90 },
    ]);
    const harmony = parsed.tracks[2]!;
    expect(harmony.name).toBe("Harmony");
    expect(harmony.notes).toEqual([
      { channel: 1, pitch: 48, onTick: 0, offTick: 1920, velocity: 70 },
      { channel: 1, pitch: 52, onTick: 0, offTick: 1920, velocity: 70 },
      { channel: 1, pitch: 55, onTick: 0, offTick: 1920, velocity: 70 },
    ]);
  });

  it("la resolución antigua (Q=2) da los mismos ticks MIDI", () => {
    const request = legacy();
    const result = search(request);
    expect(result.totalCost).toBe(10);
    const parsed = parseMidi(melodyToMidi(result.melody!, request.config));
    expect(parsed.tracks[1]!.notes).toEqual([
      { channel: 0, pitch: 60, onTick: 0, offTick: 480, velocity: 90 },
      { channel: 0, pitch: 64, onTick: 480, offTick: 960, velocity: 90 },
      { channel: 0, pitch: 67, onTick: 960, offTick: 1920, velocity: 90 },
    ]);
  });

  it("usa el tempo de la configuración y omite silencios", () => {
    const request = fine();
    request.config.bpm = 60;
    const melody: MusicalEvent[] = [
      { pitch: 60, start: 0, duration: 8, velocity: 90 },
      { pitch: null, start: 8, duration: 8, velocity: 90 },
      { pitch: 67, start: 16, duration: 16, velocity: 90 },
    ];
    const parsed = parseMidi(melodyToMidi(melody, request.config));
    expect(parsed.tracks[0]!.tempo).toBe(1_000_000); // 60 BPM.
    expect(parsed.tracks[1]!.notes).toEqual([
      { channel: 0, pitch: 60, onTick: 0, offTick: 480, velocity: 90 },
      { channel: 0, pitch: 67, onTick: 960, offTick: 1920, velocity: 90 },
    ]);
  });

  it("sin acompañamiento exporta solo 2 pistas", () => {
    const request = fine();
    const result = search(request);
    const parsed = parseMidi(melodyToMidi(result.melody!, request.config, { includeHarmony: false }));
    expect(parsed.ntracks).toBe(2);
    expect(parsed.tracks.map(t => t.name)).toEqual(["MelodyPath", "Melody"]);
  });

  it("rechaza melodía vacía y tempo inválido", () => {
    const request = fine();
    expect(() => melodyToMidi([], request.config)).toThrow("No hay melodía");
    expect(() => melodyToMidi([{ pitch: 60, start: 0, duration: 8, velocity: 90 }], { ...request.config, bpm: 0 })).toThrow("tempo");
    expect(() => melodyToMidi([{ pitch: 60, start: 0, duration: 8, velocity: 90 }], { ...request.config, bpm: Number.NaN })).toThrow("tempo");
  });
});

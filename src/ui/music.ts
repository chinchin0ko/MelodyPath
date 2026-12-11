import { TICKS_PER_BAR, TICKS_PER_QUARTER } from "../core/music/rhythm.js";
import type { Chord, SearchConfig } from "../types/search.js";
import { getScaleNotes } from "../core/music/model.js";
export const NOTE_NAMES = ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];
export const NOTE_NAMES_FLAT = ["Do", "Re♭", "Re", "Mi♭", "Mi", "Fa", "Sol♭", "Sol", "La♭", "La", "Si♭", "Si"];
export const CHORD_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
// ¿La tonalidad se escribe con bemoles? Mayores con bemoles: Reb, Mib, Fa, Lab, Sib.
// Menores naturales con bemoles: Dom, Rem, Mibm, Fam, Solm, Labm, Sibm.
// Fa♯ (pc 6) queda con sostenidos en ambos casos: es Fa♯ mayor/menor, no Sol♭.
export function usesFlats(tonic: number, scale: SearchConfig["scale"]): boolean {
  const pc = ((tonic % 12) + 12) % 12;
  return scale === "major" ? [1, 3, 5, 8, 10].includes(pc) : [0, 2, 3, 5, 7, 8, 10].includes(pc);
}
// Nombre de nota sensible a la tonalidad (H-13): en tonalidades con bemoles,
// la clase 10 es Si♭ (no La♯), la 1 es Re♭, la 3 es Mi♭ y la 8 es La♭.
// Sin tónica/escala se conserva la escritura con sostenidos de siempre,
// así que ningún uso existente cambia de nombre.
export const noteName = (pitch: number, tonic?: number, scale?: SearchConfig["scale"]): string => {
  const names = tonic !== undefined && scale !== undefined && usesFlats(tonic, scale) ? NOTE_NAMES_FLAT : NOTE_NAMES;
  return `${names[pitch % 12]}${Math.floor(pitch / 12) - 1}`;
};
// Nombre de una tónica en los selectores: cada clase usa su ortografía habitual
// (Si♭, Re♭, Mi♭, La♭ con bemol; Fa♯ con sostenido; el resto natural o con sostenido).
export const tonicName = (pitchClass: number): string => {
  const pc = ((pitchClass % 12) + 12) % 12;
  return [1, 3, 8, 10].includes(pc) ? NOTE_NAMES_FLAT[pc] : NOTE_NAMES[pc];
};
export type Quality = "major" | "minor" | "diminished";
export function chord(root: number, quality: Quality, index: number): Chord {
  const intervals = quality === "major" ? [0, 4, 7] : quality === "minor" ? [0, 3, 7] : [0, 3, 6];
  return { name: CHORD_NAMES[root] + (quality === "minor" ? "m" : quality === "diminished" ? "°" : ""), root,
    pitchClasses: intervals.map(n => (n + root) % 12), start: index * TICKS_PER_BAR, duration: TICKS_PER_BAR };
}
export function chordQuality(c: Chord): Quality {
  const intervals = c.pitchClasses.map(pc => (pc - c.root + 12) % 12);
  return intervals.includes(4) ? "major" : intervals.includes(6) ? "diminished" : "minor";
}
export const defaultConfig = (): SearchConfig => ({
  ticksPerQuarter: TICKS_PER_QUARTER, tonic: 0, scale: "major", startPitch: 60, targetPitch: 67, minPitch: 60, maxPitch: 72, bars: 1, bpm: 120,
  allowedDurations: [4, 8, 16], progression: [chord(0, "major", 0)], allowRests: false,
  maxInterval: 4, maxRepetitions: 2, minDistinctPitches: 3, minDistinctDurations: 2,
  weights: { interval: 1, harmony: 3, repetition: 2, rest: 1 },
});
// Cambio solo de registro (H-06): traslada el rango y las notas inicial y objetivo
// la misma cantidad de octavas y conserva la progresión tal cual (raíces, tipos y
// clases de altura). Trasladar una octava conserva la clase de altura, así que los
// extremos siguen perteneciendo a la escala; si aun así quedaran fuera del rango,
// se usa como respaldo la nota más grave o el quinto grado de la escala nueva.
export function changeOctave(c: SearchConfig, octave: number): SearchConfig {
  const currentOctave = Math.floor(c.minPitch / 12) - 1;
  const shift = (octave - currentOctave) * 12;
  if (shift === 0) return c;
  const minPitch = c.minPitch + shift;
  const maxPitch = c.maxPitch + shift;
  const pitches = getScaleNotes(c.tonic, c.scale, minPitch, maxPitch);
  const shiftPitch = (p: number, fallback: number): number => {
    const q = p + shift;
    return pitches.includes(q) ? q : fallback;
  };
  return { ...c, minPitch, maxPitch,
    startPitch: shiftPitch(c.startPitch, minPitch),
    targetPitch: shiftPitch(c.targetPitch, pitches[4] ?? minPitch) };
}
export function retune(c: SearchConfig, tonic: number, scale: SearchConfig["scale"], octave: number): SearchConfig {
  // Solo cambia el registro: no se reconstruye la progresión ni se resetean
  // los acordes personalizados. Cambiar tonalidad o escala sí reconstruye.
  if (tonic === c.tonic && scale === c.scale) return changeOctave(c, octave);
  const minPitch = (octave + 1) * 12 + tonic;
  const maxPitch = minPitch + 12;
  const pitches = getScaleNotes(tonic, scale, minPitch, maxPitch);
  return { ...c, tonic, scale, minPitch, maxPitch, startPitch: minPitch, targetPitch: pitches[4],
    progression: Array.from({ length: c.bars }, (_, i) => chord(tonic, scale, i)) };
}

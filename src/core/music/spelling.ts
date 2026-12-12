/**
 * Escritura musical sensible a la tonalidad (H-19; centraliza H-13).
 *
 * Única fuente de verdad para cómo se escribe una altura: la letra y la
 * alteración se deducen de la tonalidad/escala vigente, no de una tabla
 * fija con sostenidos. `src/ui/music.ts` delega en este módulo, y el
 * análisis didáctico (`core/analysis`) lo usa para nombrar notas,
 * identificar intervalos y nombrar la tonalidad.
 *
 * Reglas:
 * - Una altura que pertenece a la escala toma la letra de su grado (la
 *   tónica fija la letra inicial y cada grado avanza una letra). Así, en
 *   Fa mayor Si♭ es Si (grado IV) y en Fa♯ mayor Mi♯ es Mi (grado VII).
 * - Una altura cromática toma la escritura con la menor alteración: si
 *   coincide con el natural de una letra vecina, es ese natural; si no,
 *   sostenido en tonalidades con sostenidos y bemol en tonalidades con
 *   bemoles (misma convención de armadura que `usesFlats`).
 * - La octava escrita sigue a la letra: Si♯ pertenece a la octava de Si
 *   y Do♭ a la de Do, aunque suenen en la octava vecina, para que la
 *   posición diatónica sea coherente (Si→Si♯ es unísono aumentado).
 */

import { SCALES } from "./model.js";

export type ScaleKind = "major" | "minor";

/** Nombres de las letras (Do=0 ... Si=6). */
export const LETTER_NAMES = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"] as const;
/** Clase de altura de cada letra natural. */
export const NATURAL_PC = [0, 2, 4, 5, 7, 9, 11] as const;
/** Letra de cada clase de altura en escritura con sostenidos. */
const SHARP_LETTER = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
/** Letra de cada clase de altura en escritura con bemoles. */
const FLAT_LETTER = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];

// ¿La tonalidad se escribe con bemoles? Mayores con bemoles: Reb, Mib, Fa, Lab, Sib.
// Menores naturales con bemoles: Dom, Rem, Mibm, Fam, Solm, Labm, Sibm.
// Fa♯ (pc 6) queda con sostenidos en ambos casos: es Fa♯ mayor/menor, no Sol♭.
export function usesFlats(tonic: number, scale: ScaleKind): boolean {
  const pc = ((tonic % 12) + 12) % 12;
  return scale === "major" ? [1, 3, 5, 8, 10].includes(pc) : [0, 2, 3, 5, 7, 8, 10].includes(pc);
}

/** Letra (0=Do ... 6=Si) con la que se escribe la tónica en esta tonalidad/escala. */
export function tonicLetter(tonic: number, scale: ScaleKind): number {
  const pc = ((tonic % 12) + 12) % 12;
  return usesFlats(tonic, scale) ? FLAT_LETTER[pc] : SHARP_LETTER[pc];
}

/** Diferencia con signo entre dos clases de altura, normalizada a [-6, 6]. */
function signedDiff(pc: number, natural: number): number {
  const d = (((pc - natural) % 12) + 12) % 12;
  return d > 6 ? d - 12 : d;
}

export interface SpelledPitch {
  /** Letra diatónica dentro de la octava (0=Do ... 6=Si). */
  letter: number;
  /** Alteración: -1 bemol, 0 natural, +1 sostenido. */
  accidental: -1 | 0 | 1;
  /** Nombre sin octava, p. ej. "Mi♭". */
  name: string;
  /** Posición diatónica absoluta (letra + 7 por octava escrita). */
  letterPosition: number;
  /** Octava escrita (Do4 = 60; Si♯3 suena como Do4). */
  octave: number;
}

/**
 * Deletrea una altura MIDI en la tonalidad/escala vigentes.
 * Sin tónica/escala (valores por defecto Do mayor) conserva la escritura
 * con sostenidos de siempre.
 */
export function spellPitch(pitch: number, tonic = 0, scale: ScaleKind = "major"): SpelledPitch {
  const pc = ((pitch % 12) + 12) % 12;
  const tLetter = tonicLetter(tonic, scale);
  const intervals: readonly number[] = SCALES[scale];
  const off = (((pc - tonic) % 12) + 12) % 12;
  const degree = intervals.indexOf(off);
  let letter: number;
  let accidental: -1 | 0 | 1;
  if (degree >= 0) {
    // Nota de la escala: la letra es la de su grado.
    letter = (tLetter + degree) % 7;
    // La alteración de un grado es siempre -1, 0 o +1 en estas escalas.
    accidental = signedDiff(pc, NATURAL_PC[letter]) as -1 | 0 | 1;
  } else {
    // Nota cromática: está en el tono entero entre dos grados vecinos.
    let lower = 0;
    for (let i = 0; i < intervals.length; i++) if (intervals[i] < off) lower = i;
    const upper = (lower + 1) % intervals.length;
    const lowerLetter = (tLetter + lower) % 7;
    const upperLetter = (tLetter + upper) % 7;
    // Sostenido del grado inferior o bemol del grado superior, lo que
    // altere menos; en empate, la convención de la armadura. Un valor ±2
    // nunca gana: su alternativa es siempre el natural vecino (0).
    const sharpAcc = signedDiff(pc, NATURAL_PC[lowerLetter]);
    const flatAcc = signedDiff(pc, NATURAL_PC[upperLetter]);
    if (Math.abs(sharpAcc) < Math.abs(flatAcc) || (Math.abs(sharpAcc) === Math.abs(flatAcc) && !usesFlats(tonic, scale))) {
      letter = lowerLetter;
      accidental = sharpAcc as -1 | 0 | 1;
    } else {
      letter = upperLetter;
      accidental = flatAcc as -1 | 0 | 1;
    }
  }
  // La octava escrita sigue a la letra: Si♯ pertenece a la octava de Si y
  // Do♭ a la de Do, aunque suenen en la octava vecina.
  let octave = Math.floor(pitch / 12) - 1;
  if (letter === 6 && accidental === 1) octave -= 1;
  if (letter === 0 && accidental === -1) octave += 1;
  const accidentalMark = accidental === 1 ? "♯" : accidental === -1 ? "♭" : "";
  return {
    letter,
    accidental,
    name: `${LETTER_NAMES[letter]}${accidentalMark}`,
    letterPosition: 7 * octave + letter,
    octave,
  };
}

/** Nombre de una altura con su octava, p. ej. "Mi♭4". */
export function noteNameFor(pitch: number, tonic = 0, scale: ScaleKind = "major"): string {
  const spelled = spellPitch(pitch, tonic, scale);
  return `${spelled.name}${spelled.octave}`;
}

/** Posición diatónica absoluta de una altura (letra + 7 por octava escrita). */
export function letterPositionFor(pitch: number, tonic = 0, scale: ScaleKind = "major"): number {
  return spellPitch(pitch, tonic, scale).letterPosition;
}

/** Nombre de una tónica en su tonalidad/escala, p. ej. "Si♭" o "Do♯". */
export function tonicNameFor(tonic: number, scale: ScaleKind): string {
  return spellPitch(tonic, tonic, scale).name;
}

import { describe, expect, it } from "vitest";
import type { Chord, MusicalEvent } from "../src/types/search.js";
import { analyzeMelodyNotes, analyzeNote, chordAt, chordRoleOf, intervalBetween } from "../src/core/analysis/analysis.js";
import { chord } from "../src/ui/music.js";

const C: Chord = chord(0, "major", 0); // C mayor: Do, Mi, Sol
const ctx = (chordArg: Chord | null = C) => ({ tonic: 0, scale: "major" as const, chord: chordArg });
const ev = (pitch: number | null, start: number, duration = 8): MusicalEvent => ({ pitch, start, duration, velocity: 90 });

describe("intervalos (sin ponderar)", () => {
  it("nombra tercera mayor, quinta justa y segunda menor", () => {
    expect(intervalBetween(60, 64)).toEqual({ semitones: 4, direction: "ascendente", name: "tercera mayor", number: 3 });
    expect(intervalBetween(60, 67)).toEqual({ semitones: 7, direction: "ascendente", name: "quinta justa", number: 5 });
    expect(intervalBetween(64, 65)).toEqual({ semitones: 1, direction: "ascendente", name: "segunda menor", number: 2 });
    expect(intervalBetween(67, 60)).toEqual({ semitones: 7, direction: "descendente", name: "quinta justa", number: 5 });
    expect(intervalBetween(60, 60)).toEqual({ semitones: 0, direction: "igual", name: "unísono", number: 1 });
  });
});

describe("H-01: análisis por nota independiente de alpha", () => {
  it("Mi4 después de Do4 sobre C: tercera mayor, 4 semitonos, grado III, tercera del acorde, pertenece al acorde", () => {
    // El análisis no recibe pesos: el mismo resultado vale con cualquier alpha, incluso alpha = 0.
    const a = analyzeNote(ev(64, 8), 60, null, ctx());
    expect(a.interval).toEqual({ semitones: 4, direction: "ascendente", name: "tercera mayor", number: 3 });
    expect(a.scaleDegree).toBe(3);
    expect(a.degreeRoman).toBe("III");
    expect(a.chordRole).toBe("tercera mayor del acorde");
    expect(a.inChord).toBe(true);
    expect(a.harmonicMembership).toBe("pertenece al acorde");
    expect(a.explanation).toContain("tercera mayor");
    expect(a.explanation).toContain("grado III");
  });

  it("primera nota: sin intervalo previo", () => {
    const a = analyzeNote(ev(60, 0), null, ev(64, 8), ctx());
    expect(a.interval).toBeNull();
    expect(a.scaleDegree).toBe(1);
    expect(a.degreeRoman).toBe("I");
    expect(a.chordRole).toBe("tónica del acorde");
    expect(a.explanation).toContain("primera nota");
  });

  it("una nota ajena al acorde no se describe como incorrecta", () => {
    // Re4 (62) sobre C: grado II, de la escala pero no del acorde.
    const a = analyzeNote(ev(62, 8), 60, ev(64, 16), ctx());
    expect(a.inChord).toBe(false);
    expect(a.inScale).toBe(true);
    expect(a.scaleDegree).toBe(2);
    expect(a.harmonicMembership).toBe("pertenece a la escala, pero no al acorde");
    expect(a.explanation).not.toContain("es incorrecta");
    expect(a.explanation).toContain("no la hace incorrecta");
    expect(a.melodicRole).toBe("nota de paso");
  });

  it("nota fuera de escala: grado nulo y cromática", () => {
    const a = analyzeNote(ev(61, 8), 60, null, ctx());
    expect(a.inScale).toBe(false);
    expect(a.scaleDegree).toBeNull();
    expect(a.degreeRoman).toBeNull();
    expect(a.explanation).toContain("cromática");
  });

  it("acorde disminuido: quinta disminuida del acorde", () => {
    const dim = chord(11, "diminished", 0); // B°: Si, Re, Fa
    const a = analyzeNote(ev(65, 0), null, null, { tonic: 0, scale: "major", chord: dim });
    expect(a.chordRole).toBe("quinta disminuida del acorde");
    expect(a.inChord).toBe(true);
    expect(chordRoleOf(59, dim)).toBe("tónica del acorde");
    expect(chordRoleOf(62, dim)).toBe("tercera menor del acorde");
  });

  it("bordadura: se aleja un paso y regresa a la misma nota", () => {
    const notes = analyzeMelodyNotes([ev(60, 0), ev(62, 8), ev(60, 16)], { tonic: 0, scale: "major", progression: [C], bars: 1 });
    expect(notes[1].melodicRole).toBe("bordadura");
    expect(notes[1].explanation).toContain("bordadura");
  });

  it("silencio entre notas: el intervalo se mide contra la última altura sonada", () => {
    const notes = analyzeMelodyNotes([ev(60, 0), ev(null, 8), ev(64, 16)], { tonic: 0, scale: "major", progression: [C], bars: 1 });
    expect(notes[1].isRest).toBe(true);
    expect(notes[1].interval).toBeNull();
    expect(notes[2].interval?.semitones).toBe(4);
    expect(notes[2].interval?.name).toBe("tercera mayor");
  });

  it("tensión que se resuelve por grado conjunto en un tono del acorde", () => {
    const notes = analyzeMelodyNotes([ev(60, 0), ev(62, 8), ev(64, 16)], { tonic: 0, scale: "major", progression: [C], bars: 1 });
    expect(notes[1].melodicRole).toBe("nota de paso");
    expect(notes[2].melodicRole).toBe("resolución");
  });

  it("chordAt elige el acorde activo por inicio del evento", () => {
    const Am = chord(9, "minor", 1);
    expect(chordAt([C, Am], 0)).toBe(C);
    expect(chordAt([C, Am], 32)).toBe(Am);
    expect(chordAt([C, Am], 40)).toBe(Am);
  });
});

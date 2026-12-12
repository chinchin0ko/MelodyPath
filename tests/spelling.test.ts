import { describe, expect, it } from "vitest";
import { NATURAL_PC, noteNameFor, spellPitch, tonicNameFor } from "../src/core/music/spelling.js";
import { noteName, tonicName, usesFlats } from "../src/ui/music.js";

describe("H-19: escritura sensible a la tonalidad (spelling centralizado)", () => {
  it("toda altura en toda tonalidad se deletrea con alteración simple y recupera su clase", () => {
    for (let tonic = 0; tonic < 12; tonic++) {
      for (const scale of ["major", "minor"] as const) {
        for (let pitch = 0; pitch < 128; pitch++) {
          const s = spellPitch(pitch, tonic, scale);
          expect([-1, 0, 1]).toContain(s.accidental);
          expect((NATURAL_PC[s.letter] + s.accidental + 12) % 12).toBe(((pitch % 12) + 12) % 12);
        }
      }
    }
  });

  it("los grados de la escala toman la letra del grado", () => {
    // Fa♯ mayor: Mi♯ es Mi (grado VII), no Fa.
    expect(noteNameFor(65, 6, "major")).toBe("Mi♯4");
    // Si♭ mayor: Mi♭ es Mi (grado IV).
    expect(noteNameFor(63, 10, "major")).toBe("Mi♭4");
    // Do menor: Mi♭, La♭ y Si♭ son grados de la escala.
    expect(noteNameFor(63, 0, "minor")).toBe("Mi♭4");
    expect(noteNameFor(68, 0, "minor")).toBe("La♭4");
    expect(noteNameFor(70, 0, "minor")).toBe("Si♭4");
  });

  it("las cromáticas usan la alteración menor y la convención de la armadura", () => {
    // En Re♭ mayor, Re natural es Re (no Mi doble bemol).
    expect(noteNameFor(62, 1, "major")).toBe("Re4");
    // En Fa♯ mayor, Sol natural es Sol (no Fa doble sostenido).
    expect(noteNameFor(67, 6, "major")).toBe("Sol4");
    // En Do mayor el cromático entre Re y Mi es Re♯; en Do menor es Mi♭.
    expect(noteNameFor(63, 0, "major")).toBe("Re♯4");
    expect(noteNameFor(63, 0, "minor")).toBe("Mi♭4");
  });

  it("el natural gana a la alteración: en Si mayor, Do4 es Do (no Si♯)", () => {
    expect(noteNameFor(60, 11, "major")).toBe("Do4");
    expect(noteNameFor(59, 11, "major")).toBe("Si3");
  });

  it("el nombre de la tónica depende de la escala", () => {
    expect(tonicNameFor(1, "major")).toBe("Re♭");
    expect(tonicNameFor(1, "minor")).toBe("Do♯");
    expect(tonicNameFor(10, "major")).toBe("Si♭");
    expect(tonicNameFor(10, "minor")).toBe("Si♭");
    expect(tonicNameFor(6, "major")).toBe("Fa♯");
  });

  it("ui/music.ts sigue delegando en el módulo centralizado", () => {
    expect(noteName(70, 10, "major")).toBe("Si♭4");
    expect(noteName(70, 0, "major")).toBe("La♯4");
    expect(noteName(63, 0, "minor")).toBe("Mi♭4");
    expect(noteName(70)).toBe("La♯4");
    expect(tonicName(1)).toBe("Re♭");
    expect(tonicName(6)).toBe("Fa♯");
    expect(usesFlats(10, "major")).toBe(true);
    expect(usesFlats(6, "major")).toBe(false);
  });
});

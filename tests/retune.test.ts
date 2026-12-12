import { describe, expect, it } from "vitest";
import type { SearchConfig } from "../src/types/search.js";
import { changeOctave, chord, defaultConfig, noteName, retune, tonicName, usesFlats } from "../src/ui/music.js";

// Progresión personalizada C–Am–F–G (la de la auditoría, §17).
const customConfig = (): SearchConfig => {
  const c = defaultConfig();
  c.bars = 4;
  c.progression = [chord(0, "major", 0), chord(9, "minor", 1), chord(5, "major", 2), chord(7, "major", 3)];
  c.minPitch = 60;
  c.maxPitch = 72;
  c.startPitch = 60;
  c.targetPitch = 67;
  return c;
};

describe("H-06: cambiar registro conserva la armonía", () => {
  it("cambiar de octava no altera los acordes personalizados C–Am–F–G", () => {
    const c = customConfig();
    const up = retune(c, c.tonic, c.scale, 5);
    expect(up.progression.map(ch => ch.name)).toEqual(["C", "Am", "F", "G"]);
    expect(up.progression.map(ch => ch.root)).toEqual([0, 9, 5, 7]);
    expect(up.progression.map(ch => ch.pitchClasses)).toEqual(c.progression.map(ch => ch.pitchClasses));
    expect(up.progression.map(ch => ch.start)).toEqual([0, 32, 64, 96]);
    expect(up.minPitch).toBe(72);
    expect(up.maxPitch).toBe(84);
    expect(up.startPitch).toBe(72);
    expect(up.targetPitch).toBe(79);
    expect(up.tonic).toBe(c.tonic);
    expect(up.scale).toBe(c.scale);
  });

  it("bajar de octava traslada los extremos una octava hacia abajo sin tocar acordes", () => {
    const c = customConfig();
    const down = changeOctave(c, 3);
    expect(down.progression.map(ch => ch.name)).toEqual(["C", "Am", "F", "G"]);
    expect(down.minPitch).toBe(48);
    expect(down.maxPitch).toBe(60);
    expect(down.startPitch).toBe(48);
    expect(down.targetPitch).toBe(55);
    // La configuración original no se muta.
    expect(c.minPitch).toBe(60);
    expect(c.startPitch).toBe(60);
  });

  it("cambiar de octava dos veces equivale a un salto de dos octavas", () => {
    const c = customConfig();
    const twice = changeOctave(changeOctave(c, 5), 3);
    expect(twice.progression.map(ch => ch.name)).toEqual(["C", "Am", "F", "G"]);
    expect(twice.minPitch).toBe(48);
    expect(twice.startPitch).toBe(48);
    expect(twice.targetPitch).toBe(55);
  });

  it("cambiar de octava a la misma octava no cambia nada", () => {
    const c = customConfig();
    expect(changeOctave(c, 4)).toBe(c);
  });

  it("cambiar tonalidad sí reconstruye la progresión y resetea los extremos", () => {
    const c = customConfig();
    const retuned = retune(c, 7, "major", 4);
    expect(retuned.progression.map(ch => ch.name)).toEqual(["G", "G", "G", "G"]);
    expect(retuned.minPitch).toBe(67);
    expect(retuned.startPitch).toBe(67);
    expect(retuned.targetPitch).toBe(74);
  });

  it("cambiar escala sí reconstruye la progresión con acordes menores", () => {
    const c = customConfig();
    const retuned = retune(c, 0, "minor", 4);
    expect(retuned.progression.map(ch => ch.name)).toEqual(["Cm", "Cm", "Cm", "Cm"]);
    expect(retuned.startPitch).toBe(60);
  });
});

describe("H-13: nombres de notas sensibles a la tonalidad", () => {
  it("en Sib mayor la clase 10 es Si bemol, no La sostenido", () => {
    expect(noteName(70, 10, "major")).toBe("Si♭4");
    expect(noteName(58, 10, "major")).toBe("Si♭3");
    expect(noteName(70, 0, "major")).toBe("La♯4");
  });

  it("sin tonalidad se conserva la escritura con sostenidos de siempre", () => {
    expect(noteName(70)).toBe("La♯4");
    expect(noteName(61)).toBe("Do♯4");
    expect(noteName(66)).toBe("Fa♯4");
  });

  it("en Fa mayor Re bemol sustituye a Do sostenido", () => {
    expect(noteName(61, 5, "major")).toBe("Re♭4");
    expect(noteName(63, 5, "major")).toBe("Mi♭4");
    expect(noteName(68, 5, "major")).toBe("La♭4");
  });

  it("en tonalidades con sostenidos los sostenidos se mantienen", () => {
    expect(noteName(66, 7, "major")).toBe("Fa♯4");
    expect(noteName(61, 2, "major")).toBe("Do♯4");
    expect(noteName(70, 4, "major")).toBe("La♯4");
    // Fa♯ mayor/menor usa sostenidos, no Sol♭.
    expect(noteName(66, 6, "major")).toBe("Fa♯4");
    expect(noteName(66, 6, "minor")).toBe("Fa♯4");
  });

  it("en menores con bemoles también se usan bemoles", () => {
    expect(noteName(63, 2, "minor")).toBe("Mi♭4");
    expect(noteName(70, 0, "minor")).toBe("Si♭4");
    expect(noteName(58, 7, "minor")).toBe("Si♭3");
  });

  it("usesFlats distingue armaduras de bemoles y de sostenidos", () => {
    expect(usesFlats(10, "major")).toBe(true);
    expect(usesFlats(1, "major")).toBe(true);
    expect(usesFlats(5, "major")).toBe(true);
    expect(usesFlats(0, "major")).toBe(false);
    expect(usesFlats(7, "major")).toBe(false);
    expect(usesFlats(6, "major")).toBe(false);
    expect(usesFlats(2, "minor")).toBe(true);
    expect(usesFlats(9, "minor")).toBe(false);
    expect(usesFlats(4, "minor")).toBe(false);
  });

  it("tonicName escribe cada tónica con su ortografía habitual", () => {
    expect(tonicName(10)).toBe("Si♭");
    expect(tonicName(1)).toBe("Re♭");
    expect(tonicName(3)).toBe("Mi♭");
    expect(tonicName(8)).toBe("La♭");
    expect(tonicName(6)).toBe("Fa♯");
    expect(tonicName(0)).toBe("Do");
    expect(tonicName(7)).toBe("Sol");
  });
});

it.each([undefined, 2] as const)("H-28: cambiar escala o tonalidad conserva la resolución antigua %s", resolution => {
  const c = { ...defaultConfig(), ticksPerQuarter: resolution, bars: 2, allowedDurations: [1, 2, 4], progression: [chord(0, "major", 0, 2), chord(7, "major", 1, 2)] };
  for (const next of [retune(c, 7, "major", 4), retune(c, 0, "minor", 4)]) {
    expect(next.progression.map(ch => [ch.start, ch.duration])).toEqual([[0, 8], [8, 8]]);
    expect(next.allowedDurations).toEqual([1, 2, 4]);
  }
});

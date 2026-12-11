import { describe, expect, it } from "vitest";
import { search } from "../src/core/search/search.js";
import { defaultConfig, chord } from "../src/ui/music.js";
import { eventWindow, playbackEvents } from "../src/audio/timeline.js";

describe("escalamiento E2", () => {
  it.each([2, 4])("resuelve %i compases con ambos algoritmos al mismo costo", bars => {
    const config = defaultConfig();
    config.bars = bars;
    config.progression = Array.from({ length: bars }, (_, i) => chord(0, "major", i));
    const astar = search({ config, algorithm: "astar" });
    const uniform = search({ config, algorithm: "uniform_cost" });
    expect(astar.status).toBe("SOLVED");
    expect(uniform.status).toBe("SOLVED");
    expect(astar.totalCost).toBe(uniform.totalCost);
    expect(astar.validation?.allConstraintsSatisfied).toBe(true);
    expect(astar.validation?.totalDuration).toBe(32 * bars);
    for (const event of astar.melody!) expect(event.start % 32 + event.duration).toBeLessThanOrEqual(32);
  });
  it("respeta progresión cambiante y restricciones de cuatro compases", () => {
    const config = defaultConfig();
    Object.assign(config, { bars: 4, maxInterval: 7, minDistinctPitches: 5, allowRests: true,
      progression: [chord(0, "major", 0), chord(9, "minor", 1), chord(5, "major", 2), chord(7, "major", 3)] });
    const astar = search({ config, algorithm: "astar" });
    const uniform = search({ config, algorithm: "uniform_cost" });
    expect(astar.status).toBe("SOLVED");
    expect(uniform.status).toBe("SOLVED");
    expect(astar.totalCost).toBe(uniform.totalCost);
    expect(astar.validation?.allConstraintsSatisfied).toBe(true);
  });
});

describe("línea temporal de audio", () => {
  it("reanuda notas sostenidas desde su posición, omite las terminadas y programa las futuras", () => {
    const note = { pitch: 60, start: 2, duration: 4, velocity: 90 };
    expect(eventWindow(note, 4, 0.25)).toEqual({ delay: 0, offset: 0.5, duration: 0.5 });
    expect(eventWindow(note, 0, 0.25)).toEqual({ delay: 0.5, offset: 0, duration: 1 });
    expect(eventWindow(note, 6, 0.25)).toBeNull();
    expect(eventWindow(note, 4, 0.5)).toEqual({ delay: 0, offset: 1, duration: 1 });
  });
  it("convierte acordes en notas simultáneas ascendentes desde su fundamental", () => {
    const events = playbackEvents([{ pitch: null, start: 0, duration: 1, velocity: 90 }], [chord(9, "minor", 0)]);
    expect(events.map(e => e.pitch)).toEqual([57, 60, 64]);
    expect(events.every(e => e.track === "harmony" && e.start === 0 && e.duration === 32)).toBe(true);
  });
});

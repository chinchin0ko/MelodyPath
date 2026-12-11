import type { SearchConfig } from "../../types/search.js";

export const TICKS_PER_QUARTER = 8;
export const TICKS_PER_BAR = 4 * TICKS_PER_QUARTER;
export const RHYTHM_FIGURES = [
  { ticks: 16, name: "Blanca", symbol: "𝅗𝅥", beats: "2 tiempos" },
  { ticks: 8, name: "Negra", symbol: "♩", beats: "1 tiempo" },
  { ticks: 4, name: "Corchea", symbol: "♪", beats: "½ tiempo" },
  { ticks: 2, name: "Semicorchea", symbol: "𝅘𝅥𝅯", beats: "¼ tiempo" },
  { ticks: 1, name: "Fusa", symbol: "𝅘𝅥𝅰", beats: "⅛ tiempo" },
] as const;

// Requests predating this field retain their original eighth-note tick.
export const ticksPerQuarter = (config: Pick<SearchConfig, "ticksPerQuarter">): number => config.ticksPerQuarter ?? 2;
export const ticksPerBar = (config: Pick<SearchConfig, "ticksPerQuarter">): number => 4 * ticksPerQuarter(config);
export const secondsPerTick = (bpm: number, resolution = 2): number => 60 / (bpm * resolution);
export const durationName = (ticks: number): string => RHYTHM_FIGURES.find(f => f.ticks === ticks)?.name ?? `${ticks} ticks`;

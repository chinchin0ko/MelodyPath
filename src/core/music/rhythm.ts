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
// H-24: el nombre de la figura depende de la duración relativa a la negra,
// no de los ticks absolutos: con Q=2 (resolución antigua) 1 tick es una
// corchea y 2 una negra; con Q=8 (resolución fina) 1 tick es una fusa y 8
// una negra. Sin resolución se conserva la fina (Q=8) de siempre.
export const durationName = (ticks: number, ticksPerQuarterValue: number = TICKS_PER_QUARTER): string => {
  const quarters = ticks / ticksPerQuarterValue;
  const name = { 2: "Blanca", 1: "Negra", 0.5: "Corchea", 0.25: "Semicorchea", 0.125: "Fusa" }[quarters as 2 | 1 | 0.5 | 0.25 | 0.125];
  return name ?? `${ticks} ticks`;
};

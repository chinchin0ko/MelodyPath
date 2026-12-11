import type { CSSProperties } from "react";
const paths = {
  play: "M8 5v14l11-7z", pause: "M8 5v14M16 5v14", stop: "M6 6h12v12H6z",
  loop: "M5 8h13l-3-3m3 3-3 3M19 16H6l3 3m-3-3 3-3",
  spark: "m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z",
  music: "M9 18V5l11-2v13M9 8l11-2M9 18c0 3-6 4-6 1s6-4 6-1m11-2c0 3-6 4-6 1s6-4 6-1",
  check: "m5 12 4 4L19 6", close: "m6 6 12 12M6 18 18 6",
  volume: "M11 4 5 9H2v6h3l6 5zM15 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14",
  sliders: "M4 7h16M4 17h16M8 4v6m8 4v6",
  chart: "M4 20V10m8 10V4m8 16v-7", piano: "M3 3h18v18H3zM8 3v18m8-18v18M6 3v9m12-9v9",
  info: "M12 11v6m0-10v.1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
} as const;
export function Icon({ name, size = 20, style }: { name: keyof typeof paths; size?: number; style?: CSSProperties }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}><path d={paths[name]} /></svg>;
}

import { ticksPerBar, ticksPerQuarter, durationName } from "../core/music/rhythm.js";
import type { Chord, MusicalEvent, SearchConfig } from "../types/search.js";
import { playbackEvents, type PlaybackEvent } from "../audio/timeline.js";
import { noteName } from "../ui/music.js";
import type { NoteAnalysis } from "../core/analysis/analysis.js";
import { Icon } from "./Icon.js";

// Notas de acompañamiento de la progresión, reutilizando playbackEvents():
// cada acorde aporta sus notas simultáneas durante un compás (H-11).
// Se expone para probarla sin montar el componente.
export function harmonyLaneEvents(melody: MusicalEvent[] | null, progression: Chord[]): PlaybackEvent[] {
  return playbackEvents(melody ?? [], progression).filter(e => e.track === "harmony");
}

interface Props { config: SearchConfig; melody: MusicalEvent[] | null; tick: number; selected: number | null; select: (index: number) => void; zoom: number; busy: boolean; analyses?: NoteAnalysis[] | null; hovered?: number | null; onHover?: (index: number | null) => void }
export function PianoRoll({ config, melody, tick, selected, select, zoom, busy, analyses, hovered, onHover }: Props) {
  // H-22: el rango VISUAL se amplía según las alturas reales de la melodía
  // editable (incluidas las editadas fuera del rango de búsqueda), para que
  // ninguna nota desaparezca de la cuadrícula. El rango de búsqueda
  // (config.minPitch/maxPitch) no cambia: sigue siendo la referencia de
  // búsqueda y de la advertencia de fuera de rango. La pista de
  // acompañamiento usa la misma cuadrícula horizontal (mismo `total`).
  const melodyPitches = melody?.filter(e => e.pitch !== null).map(e => e.pitch as number) ?? [];
  const visualMaxPitch = Math.max(config.maxPitch, ...melodyPitches);
  const visualMinPitch = Math.min(config.minPitch, ...melodyPitches);
  const pitches = Array.from({ length: visualMaxPitch - visualMinPitch + 1 }, (_, i) => visualMaxPitch - i);
  const barTicks = ticksPerBar(config);
  const quarterTicks = ticksPerQuarter(config);
  const total = config.bars * barTicks;
  const gridStep = Math.min(...config.allowedDurations, quarterTicks / 2);
  const width = Math.max(640, total / gridStep * 20) * zoom;
  const height = pitches.length * 26;
  const harmony = harmonyLaneEvents(melody, config.progression);
  const harmonyByStart = new Map<number, PlaybackEvent[]>();
  for (const e of harmony) {
    const list = harmonyByStart.get(e.start) ?? [];
    list.push(e);
    harmonyByStart.set(e.start, list);
  }
  const harmonyRows = Math.max(1, ...[...harmonyByStart.values()].map(l => l.length));
  const chordNameAt = (start: number): string =>
    config.progression.find(ch => start >= ch.start && start < ch.start + ch.duration)?.name ?? "";
  const hoveredEvent = hovered !== null && hovered !== undefined ? melody?.[hovered] ?? null : null;
  const hoveredAnalysis = hovered !== null && hovered !== undefined ? analyses?.[hovered] ?? null : null;
  const tooltipLeft = hoveredEvent ? Math.min(88, Math.max(12, (hoveredEvent.start + hoveredEvent.duration / 2) / total * 100)) : 0;
  const tooltipTop = hoveredEvent ? (hoveredEvent.pitch === null ? height - 34 : (visualMaxPitch - hoveredEvent.pitch) * 26) : 0;
  const tooltipBelow = tooltipTop < 44;
  const tooltipText = hoveredEvent && hoveredAnalysis ? (hoveredAnalysis.isRest
    ? `Silencio · ${durationName(hoveredEvent.duration, quarterTicks)} · ${hoveredEvent.duration / quarterTicks} tiempos · selecciona para ver su costo`
    : `${hoveredAnalysis.name} · ${hoveredAnalysis.interval ? `${hoveredAnalysis.interval.name} ${hoveredAnalysis.interval.direction} · ${hoveredAnalysis.interval.semitones} semitonos` : "Primera nota"} · Grado ${hoveredAnalysis.degreeRoman ?? "—"} · ${hoveredAnalysis.chordRole ?? "fuera del acorde"}`) : null;
  return <div className="roll-scroll" data-testid="piano-roll">
    <div className="roll-inner" style={{ minWidth: width + 64 }}>
      <div className="ruler"><span className="ruler-key">4/4</span><div className="ruler-beats">{Array.from({ length: config.bars * 4 }, (_, i) => <span key={i} className={i % 4 === 0 ? "bar-number" : ""}>{i % 4 === 0 ? `${Math.floor(i / 4) + 1}.1` : i % 4 + 1}</span>)}</div></div>
      <div className="roll-body" style={{ height }}>
        <div className="piano-keys">{pitches.map(p => <div key={p} className={[1,3,6,8,10].includes(p % 12) ? "key black" : "key"}>{noteName(p, config.tonic, config.scale)}</div>)}</div>
        <div className="note-grid" style={{ height }}>
          <svg className="grid-lines" width="100%" height="100%" preserveAspectRatio="none" viewBox={`0 0 ${total * 100} ${height}`} aria-hidden="true">
            {pitches.map((p,i) => <g key={p}>{[1,3,6,8,10].includes(p % 12) && <rect x={0} y={i*26} width={total*100} height={26} fill="rgba(0,0,0,.13)" />}<line x1={0} x2={total*100} y1={(i+1)*26} y2={(i+1)*26} stroke="#2b3039" strokeWidth={1}/></g>)}
            {Array.from({ length: total / gridStep + 1 }, (_,i) => <line key={i} x1={i*gridStep*100} x2={i*gridStep*100} y1={0} y2={height} stroke={i * gridStep % barTicks === 0 ? '#555d6b' : i * gridStep % quarterTicks === 0 ? '#373e49' : '#292e37'} strokeWidth={i * gridStep % barTicks === 0 ? 2 : 1}/>)}
          </svg>
          {melody?.map((event, i) => event.pitch !== null && <button key={i} type="button" className={`note-block ${selected === i ? 'active' : ''}`} style={{ left: `${event.start / total * 100}%`, width: `calc(${event.duration / total * 100}% - 4px)`, top: (visualMaxPitch - event.pitch) * 26 + 3 }} title={`${noteName(event.pitch, config.tonic, config.scale)} · ${durationName(event.duration, quarterTicks)} · ${event.duration / quarterTicks} tiempos`} aria-label={`Nota ${i + 1}: ${noteName(event.pitch, config.tonic, config.scale)}, ${event.duration} ticks`} aria-pressed={selected === i} onMouseEnter={() => onHover?.(i)} onMouseLeave={() => onHover?.(null)} onFocus={() => onHover?.(i)} onBlur={() => onHover?.(null)} onClick={() => select(i)}><span>{noteName(event.pitch, config.tonic, config.scale)}</span><i /></button>)}
          {tooltipText && <div className="note-tooltip" role="tooltip" data-testid="note-tooltip" style={{ left: `${tooltipLeft}%`, top: tooltipTop, transform: tooltipBelow ? "translate(-50%, 28px)" : "translate(-50%, calc(-100% - 8px))" }}>{tooltipText}</div>}
          {melody && <div className="playhead" data-testid="playhead" style={{ left: `${tick / total * 100}%` }}><span /></div>}
          {!melody && <div className="empty-roll"><div className="empty-icon"><Icon name="music" size={28}/></div><h3>{busy ? "Buscando tu melodía…" : "Tu próxima melodía empieza aquí"}</h3><p>{busy ? "Puedes cancelar la búsqueda en cualquier momento." : "Elige tus reglas y pulsa Generar melodía."}</p></div>}
        </div>
      </div>
      <div className="rest-lane"><span>Silencios</span><div>{melody?.map((e,i) => e.pitch === null && <button key={i} type="button" className={`rest-block ${selected === i ? 'active' : ''}`} style={{ left: `${e.start/total*100}%`, width: `${e.duration/total*100}%`, ...(selected === i ? { background: '#9ac971', color: '#1d3510', borderColor: '#bee79d', borderStyle: 'solid' as const } : {}) }} title={`Silencio · ${durationName(e.duration, quarterTicks)} · ${e.duration / quarterTicks} tiempos`} aria-label={`Silencio ${i + 1}: ${durationName(e.duration, quarterTicks)}, ${e.duration} ticks`} aria-pressed={selected === i} onMouseEnter={() => onHover?.(i)} onMouseLeave={() => onHover?.(null)} onFocus={() => onHover?.(i)} onBlur={() => onHover?.(null)} onClick={() => select(i)}>―</button>)}</div></div>
      <div className="rest-lane" data-testid="harmony-lane" style={{ height: harmony.length === 0 ? undefined : harmonyRows * 22 + 8 }}><span>Acompañamiento</span><div>{[...harmonyByStart.entries()].map(([start, notes]) => notes.slice().sort((a, b) => (a.pitch ?? 0) - (b.pitch ?? 0)).map((e, j) => <div key={`${start}-${e.pitch}`} data-testid="harmony-note" className="rest-block" title={`${chordNameAt(e.start)} · ${noteName(e.pitch ?? 0, config.tonic, config.scale)} · ${durationName(e.duration, quarterTicks)}`} aria-label={`Acompañamiento ${chordNameAt(e.start)}: ${noteName(e.pitch ?? 0, config.tonic, config.scale)}`} style={{ left: `${e.start / total * 100}%`, width: `calc(${e.duration / total * 100}% - 4px)`, top: 4 + j * 22, background: '#96a9dd', color: '#1c2436', borderColor: '#c3d0f2', borderStyle: 'solid' }}>{noteName(e.pitch ?? 0, config.tonic, config.scale)}</div>))}
        {melody && <div className="playhead" data-testid="harmony-playhead" style={{ left: `${tick / total * 100}%` }}><span /></div>}
      </div></div>
    </div>
  </div>;
}

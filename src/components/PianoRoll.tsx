import { ticksPerBar, ticksPerQuarter, durationName } from "../core/music/rhythm.js";
import type { MusicalEvent, SearchConfig } from "../types/search.js";
import { noteName } from "../ui/music.js";
import { Icon } from "./Icon.js";

interface Props { config: SearchConfig; melody: MusicalEvent[] | null; tick: number; selected: number | null; select: (index: number) => void; zoom: number; busy: boolean }
export function PianoRoll({ config, melody, tick, selected, select, zoom, busy }: Props) {
  const pitches = Array.from({ length: config.maxPitch - config.minPitch + 1 }, (_, i) => config.maxPitch - i);
  const barTicks = ticksPerBar(config);
  const quarterTicks = ticksPerQuarter(config);
  const total = config.bars * barTicks;
  const gridStep = Math.min(...config.allowedDurations, quarterTicks / 2);
  const width = Math.max(640, total / gridStep * 20) * zoom;
  const height = pitches.length * 26;
  return <div className="roll-scroll" data-testid="piano-roll">
    <div className="roll-inner" style={{ minWidth: width + 64 }}>
      <div className="ruler"><span className="ruler-key">4/4</span><div className="ruler-beats">{Array.from({ length: config.bars * 4 }, (_, i) => <span key={i} className={i % 4 === 0 ? "bar-number" : ""}>{i % 4 === 0 ? `${Math.floor(i / 4) + 1}.1` : i % 4 + 1}</span>)}</div></div>
      <div className="roll-body" style={{ height }}>
        <div className="piano-keys">{pitches.map(p => <div key={p} className={[1,3,6,8,10].includes(p % 12) ? "key black" : "key"}>{noteName(p)}</div>)}</div>
        <div className="note-grid" style={{ height }}>
          <svg className="grid-lines" width="100%" height="100%" preserveAspectRatio="none" viewBox={`0 0 ${total * 100} ${height}`} aria-hidden="true">
            {pitches.map((p,i) => <g key={p}>{[1,3,6,8,10].includes(p % 12) && <rect x={0} y={i*26} width={total*100} height={26} fill="rgba(0,0,0,.13)" />}<line x1={0} x2={total*100} y1={(i+1)*26} y2={(i+1)*26} stroke="#2b3039" strokeWidth={1}/></g>)}
            {Array.from({ length: total / gridStep + 1 }, (_,i) => <line key={i} x1={i*gridStep*100} x2={i*gridStep*100} y1={0} y2={height} stroke={i * gridStep % barTicks === 0 ? '#555d6b' : i * gridStep % quarterTicks === 0 ? '#373e49' : '#292e37'} strokeWidth={i * gridStep % barTicks === 0 ? 2 : 1}/>)}
          </svg>
          {melody?.map((event, i) => event.pitch !== null && <button key={i} className={`note-block ${selected === i ? 'active' : ''}`} style={{ left: `${event.start / total * 100}%`, width: `calc(${event.duration / total * 100}% - 4px)`, top: (config.maxPitch - event.pitch) * 26 + 3 }} title={`${noteName(event.pitch)} · ${durationName(event.duration)} · ${event.duration / quarterTicks} tiempos`} aria-label={`Nota ${i + 1}: ${noteName(event.pitch)}, ${event.duration} ticks`} aria-pressed={selected === i} onClick={() => select(i)}><span>{noteName(event.pitch)}</span><i /></button>)}
          {melody && <div className="playhead" data-testid="playhead" style={{ left: `${tick / total * 100}%` }}><span /></div>}
          {!melody && <div className="empty-roll"><div className="empty-icon"><Icon name="music" size={28}/></div><h3>{busy ? "Buscando tu melodía…" : "Tu próxima melodía empieza aquí"}</h3><p>{busy ? "Puedes cancelar la búsqueda en cualquier momento." : "Elige tus reglas y pulsa Generar melodía."}</p></div>}
        </div>
      </div>
      <div className="rest-lane"><span>Silencios</span><div>{melody?.map((e,i) => e.pitch === null && <div key={i} className="rest-block" title={`Silencio · ${durationName(e.duration)}`} style={{ left: `${e.start/total*100}%`, width: `${e.duration/total*100}%` }}>―</div>)}</div></div>
    </div>
  </div>;
}

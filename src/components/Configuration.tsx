import { RHYTHM_FIGURES, ticksPerQuarter } from "../core/music/rhythm.js";
import type { SearchAlgorithm, SearchConfig, SearchLimits } from "../types/search.js";
import { getScaleNotes } from "../core/music/model.js";
import { changeOctave, chord, noteName, retune } from "../ui/music.js";
import { tonicNameFor } from "../core/music/spelling.js";
import { Icon } from "./Icon.js";

interface Props {
  config: SearchConfig; onChange: (config: SearchConfig) => void;
  algorithm: SearchAlgorithm; setAlgorithm: (value: SearchAlgorithm) => void;
  limits: SearchLimits; setLimits: (limits: SearchLimits) => void;
  busy: boolean; onGenerate: () => void; onCancel: () => void; errors: string[];
}
export function Configuration({ config: c, onChange, algorithm, setAlgorithm, limits, setLimits, busy, onGenerate, onCancel, errors }: Props) {
  const pitches = getScaleNotes(c.tonic, c.scale, c.minPitch, c.maxPitch);
  const octave = Math.floor(c.minPitch / 12) - 1;
  const update = (patch: Partial<SearchConfig>) => onChange({ ...c, ...patch });
  function barsChanged(bars: number) {
    update({ bars, progression: Array.from({ length: bars }, (_, i) => c.progression[i] ?? chord(c.tonic, c.scale, i, ticksPerQuarter(c))) });
  }
  return <aside className="configuration panel">
    <div className="panel-title"><Icon name="sliders" /><h2>Tu punto de partida</h2></div>
    <p className="muted sidebar-intro">Define el espacio. Explora las posibilidades.</p>
    <fieldset disabled={busy}>
      <details className="config-section" open>
      <summary className="section-label">ARMONÍA Y REGISTRO</summary>
      <div className="field-grid">
        <label>Tonalidad<select value={c.tonic} onChange={e => onChange(retune(c, +e.target.value, c.scale, octave))}>{Array.from({ length: 12 }, (_, i) => <option value={i} key={i}>{tonicNameFor(i, c.scale)}</option>)}</select></label>
        <label>Escala<select aria-label="Escala" value={c.scale} onChange={e => onChange(retune(c, c.tonic, e.target.value as SearchConfig["scale"], octave))}><option value="major">Mayor</option><option value="minor">Menor natural</option></select></label>
      </div>
      <label>Registro<select value={octave} onChange={e => onChange(changeOctave(c, +e.target.value))}><option value={3}>Octava 3 · grave</option><option value={4}>Octava 4 · central</option><option value={5}>Octava 5 · aguda</option></select></label>
      <div className="field-grid">
        <label>Nota inicial<select value={c.startPitch} onChange={e => update({ startPitch: +e.target.value })}>{pitches.map(p => <option value={p} key={p}>{noteName(p, c.tonic, c.scale)}</option>)}</select></label>
        <label>Nota objetivo<select value={c.targetPitch} onChange={e => update({ targetPitch: +e.target.value })}>{pitches.map(p => <option value={p} key={p}>{noteName(p, c.tonic, c.scale)}</option>)}</select></label>
      </div>
      </details>
      <details className="config-section" open>
      <summary className="section-label">TIEMPO Y RITMO</summary>
      <div className="field"><span>Compases</span><div className="segmented" role="group" aria-label="Compases">{[1, 2, 3, 4].map(b => <button type="button" key={b} aria-pressed={c.bars === b} onClick={() => barsChanged(b)}>{b}</button>)}</div></div>
      <label>Figuras permitidas</label>
      <div className="rhythm-options">{RHYTHM_FIGURES.map(f => ({ ...f, ticks: f.ticks * ticksPerQuarter(c) / 8 })).filter(f => Number.isInteger(f.ticks)).map(({ ticks: value, symbol, name, beats }) => <label key={value} className={c.allowedDurations.includes(+value) ? "rhythm selected" : "rhythm"}>
        <input type="checkbox" aria-label={name} checked={c.allowedDurations.includes(+value)} onChange={e => {
          const durations = e.target.checked ? [...c.allowedDurations, +value].sort((a,b) => a-b) : c.allowedDurations.filter(d => d !== +value);
          update({ allowedDurations: durations, minDistinctDurations: Math.max(1, Math.min(c.minDistinctDurations, durations.length)) });
        }} /><span className="music-symbol">{symbol}</span><span>{name}</span><small>{beats}</small></label>)}</div>
      <label className="check-label"><input type="checkbox" checked={c.allowRests} onChange={e => update({ allowRests: e.target.checked })} />Incluir silencios</label>
      </details>
      <details className="config-section" open>
      <summary className="section-label">BÚSQUEDA</summary>
      <label>Algoritmo<select aria-label="Algoritmo" value={algorithm} onChange={e => setAlgorithm(e.target.value as SearchAlgorithm)}><option value="astar">A* · búsqueda heurística</option><option value="uniform_cost">Costo uniforme</option></select></label>
      <label className="range-label"><span>Salto máximo <strong>{c.maxInterval} semitonos</strong></span><input type="range" min={0} max={12} value={c.maxInterval} onChange={e => update({ maxInterval: +e.target.value })} /></label>
      <details><summary>Restricciones y presupuestos</summary><div className="advanced-fields">
        <div className="field-grid">
          <label>Repeticiones máx.<input type="number" min={1} max={32} value={c.maxRepetitions} onChange={e => update({ maxRepetitions: +e.target.value })} /></label>
          <label>Alturas mínimas<input type="number" min={1} max={8} value={c.minDistinctPitches} onChange={e => update({ minDistinctPitches: +e.target.value })} /></label>
        </div>
        <label>Duraciones distintas mínimas<input type="number" min={1} max={5} value={c.minDistinctDurations} onChange={e => update({ minDistinctDurations: +e.target.value })} /></label>
        <div className="field-grid">{([['interval','Intervalo'],['harmony','Armonía'],['repetition','Repetición'],['rest','Silencio']] as const).map(([key,label]) => <label key={key}>Peso · {label}<input type="number" min={0} max={100} step={0.5} value={c.weights[key]} onChange={e => update({ weights: { ...c.weights, [key]: +e.target.value } })} /></label>)}</div>
        {([['maxExecutionTimeMs','Tiempo máximo (ms)'],['maxExpandedStates','Expansiones máximas'],['maxGeneratedStates','Sucesores máximos'],['maxFrontierSize','Entradas en frontera'],['maxRegisteredStates','Estados registrados']] as const).map(([key,label]) => <label key={key}>{label}<input type="number" min={1} value={limits[key]} onChange={e => setLimits({ ...limits, [key]: +e.target.value })} /></label>)}
      </div></details>
      </details>
    </fieldset>
    {errors.length > 0 && <div role="alert" className="validation-errors">{errors.map(e => <p key={e}>{e}</p>)}</div>}
    <button className={busy ? "button cancel-button" : "button primary generate"} onClick={busy ? onCancel : onGenerate} disabled={!busy && errors.length > 0}><Icon name={busy ? "close" : "spark"} />{busy ? "Cancelar búsqueda" : "Generar melodía"}</button>
    <p className="sidebar-foot">{busy ? "Explorando secuencias musicales…" : "Cada melodía empieza con una posibilidad."}</p>
  </aside>;
}

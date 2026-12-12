import { ticksPerBar, ticksPerQuarter, durationName } from "./core/music/rhythm.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { Configuration } from "./components/Configuration.js";
import { PianoRoll } from "./components/PianoRoll.js";
import { Icon } from "./components/Icon.js";
import { AnalysisPanel } from "./components/AnalysisPanel.js";
import { MetricsPanel } from "./components/MetricsPanel.js";
import { ProjectPanel } from "./components/ProjectPanel.js";
import { AlternativesPanel } from "./components/AlternativesPanel.js";
import { melodyToMidi } from "./core/midi/midi.js";
import { useSearch } from "./hooks/useSearch.js";
import { useAudio } from "./hooks/useAudio.js";
import { DEFAULT_SEARCH_LIMITS, validateRequest } from "./core/search/validation.js";
import { analyzeMelodyNotes } from "./core/analysis/analysis.js";
import { analyzeMelody } from "./core/analysis/metrics.js";
import { applyEdit } from "./core/project/editing.js";
import { certifyProject, createProject, parseProject, projectStatus, recomputeCost, restoreOriginal, serializeProject, withMelody } from "./core/project/project.js";
import type { MelodyProject } from "./core/project/project.js";
import type { EditOperation, EditResult } from "./core/project/editing.js";
import { CHORD_NAMES, chord, chordQuality, defaultConfig, noteName } from "./ui/music.js";
import { tonicNameFor } from "./core/music/spelling.js";
import type { Quality } from "./ui/music.js";
import type { SearchAlgorithm, SearchConfig, SearchLimits, SearchStatus, SearchRequest } from "./types/search.js";
import type { MixerSettings } from "./audio/audioEngine.js";

const messages: Record<SearchStatus, { title: string; detail: string }> = {
  SOLVED: { title: "Melodía encontrada", detail: "Solución de costo mínimo para las reglas elegidas." },
  NO_SOLUTION: { title: "No existe una solución", detail: "Se agotaron las posibilidades. Prueba ampliar el salto máximo o reducir la variedad mínima." },
  TIME_LIMIT: { title: "Se alcanzó el límite de tiempo", detail: "No se ha demostrado si existe una solución. Reduce compases o ajusta el presupuesto." },
  STATE_LIMIT: { title: "Se alcanzó el límite de estados", detail: "La búsqueda se interrumpió. Prueba un escenario más pequeño o amplía el presupuesto." },
  FRONTIER_LIMIT: { title: "Se alcanzó el límite de frontera", detail: "La búsqueda necesita más espacio. Reduce compases o amplía el presupuesto." },
  CANCELLED: { title: "Búsqueda cancelada", detail: "Puedes cambiar la configuración y volver a generar." },
  INVALID_CONFIG: { title: "Revisa la configuración", detail: "Hay parámetros que no cumplen las reglas de entrada." },
  ERROR: { title: "No se pudo completar la búsqueda", detail: "Intenta generar de nuevo. Los detalles aparecen debajo." },
};
const format = (value: number | undefined, digits = 0) => value === undefined ? "—" : value.toLocaleString("es-MX", { maximumFractionDigits: digits });

export default function App() {
  const [config, setConfig] = useState(defaultConfig);
  const [algorithm, setAlgorithm] = useState<SearchAlgorithm>("astar");
  const [limits, setLimits] = useState<SearchLimits>({ ...DEFAULT_SEARCH_LIMITS });
  const [selected, setSelected] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [loop, setLoop] = useState(false);
  const [tempoDraft, setTempoDraft] = useState("120");
  const [mixer, setMixer] = useState<MixerSettings>({ master: 0.7, melody: 0.85, harmony: 0.4, muteMelody: false, muteHarmony: false });
  const [project, setProject] = useState<MelodyProject | null>(null);
  const [selectedAlternative, setSelectedAlternative] = useState(0);
  const [activeTab, setActiveTab] = useState<"analisis" | "metricas" | "proyecto" | "alternativas" | "exportar">("analisis");
  const [hovered, setHovered] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [verifyNote, setVerifyNote] = useState<string | null>(null);
  const pending = useRef<{ id: number; request: SearchRequest; intent: "verify" | "generate"; project: MelodyProject | null } | null>(null);
  const projectRef = useRef<MelodyProject | null>(null);
  const openProjectRef = useRef<HTMLInputElement>(null);
  projectRef.current = project;
  const job = useSearch();
  const audio = useAudio();
  const errors = useMemo(() => validateRequest({ config, algorithm, limits }), [config, algorithm, limits]);
  const result = job.result;
  const melody = result?.melody ?? null;
  const displayResult = job.alternatives?.[selectedAlternative] ?? result;
  const displayMelody = project?.melody ?? melody;
  const stats = job.busy ? job.progress : result?.statistics;
  const selectedEvent = selected === null ? null : displayMelody?.[selected];
  const breakdown = selected === null ? null : project ? recomputeCost(project.melody, project.config)?.breakdown[selected] ?? null : result?.costBreakdown?.[selected];
  const status = useMemo(() => project ? projectStatus(project) : null, [project]);
  const noteAnalyses = useMemo(() => displayMelody ? analyzeMelodyNotes(displayMelody, { tonic: config.tonic, scale: config.scale, progression: config.progression, bars: config.bars, ticksPerQuarter: ticksPerQuarter(config), ticksPerBar: ticksPerBar(config) }) : null, [displayMelody, config]);
  const selectedAnalysis = selected === null ? null : noteAnalyses?.[selected] ?? null;
  const melodyMetrics = useMemo(() => displayMelody ? analyzeMelody(displayMelody, { progression: config.progression, bars: config.bars, ticksPerQuarter: ticksPerQuarter(config), ticksPerBar: ticksPerBar(config) }) : null, [displayMelody, config]);

  useEffect(() => {
    const task = pending.current;
    if (!result || !task || task.id !== job.resultRequestId) return;
    pending.current = null;
    if (task.intent === "verify") {
      const current = projectRef.current;
      if (!current || current !== task.project) return;
      try {
        setProject(certifyProject(current, result));
        setVerifyNote("Optimalidad verificada: melodía válida con el mismo costo exacto que la solución óptima.");
      } catch {
        setVerifyNote(result.status === "SOLVED"
          ? "La melodía actual no es válida o no tiene el costo óptimo: sigue sin certificación."
          : "No se pudo verificar la optimalidad en esta ejecución.");
      }
      return;
    }
    if (result.status === "SOLVED" && result.melody) {
      // El BPM puede cambiar durante la búsqueda; no afecta al costo.
      const c = { ...task.request.config, bpm: config.bpm };
      audio.setSequence(result.melody, c.progression, c.bars * ticksPerBar(c), ticksPerQuarter(c));
      setSelected(0);
      setSelectedAlternative(0);
      setActiveTab("analisis");
      setProject(createProject({ ...task.request, config: c }, result));
    }
    // Result belongs to the settings captured by the worker; musical edits clear it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  function selectNote(index: number) { setSelected(index); setHovered(null); setActiveTab("analisis"); }
  function invalidate() { pending.current = null; audio.stop(); audio.setSequence([], [], config.bars * ticksPerBar(config), ticksPerQuarter(config)); job.clear(); setSelected(null); setSelectedAlternative(0); setProject(null); setLoadError(null); setVerifyNote(null); }
  function changeConfig(next: SearchConfig) { invalidate(); setConfig(next); }
  function generate() { pending.current = null; setVerifyNote(null); audio.stop(); setSelected(null); setSelectedAlternative(0); setProject(null); setLoadError(null); const request = structuredClone({ config, algorithm, limits }); pending.current = { id: job.run(request), request, intent: "generate", project: null }; }
  // H-21: el tempo escuchado es el del proyecto: cambiarlo actualiza también
  // project.config.bpm para que lo guardado sea lo escuchado.
  function tempo(bpm: number) { if (bpm >= 40 && bpm <= 240) { setConfig(c => ({ ...c, bpm })); setProject(pr => pr ? { ...pr, config: { ...pr.config, bpm } } : pr); audio.setBpm(bpm); } }
  function changeMixer(patch: Partial<MixerSettings>) { const next = { ...mixer, ...patch }; setMixer(next); audio.setMixer(next); }

  function handleEdit(op: EditOperation): EditResult {
    if (!project) return { ok: false, error: "No hay proyecto abierto." };
    const edited = applyEdit(project.melody, op, project.config);
    if (edited.ok) {
      const next = withMelody(project, edited.melody);
      setProject(next);
      audio.setSequence(next.melody, config.progression, config.bars * ticksPerBar(config), ticksPerQuarter(config));
    }
    return edited;
  }
  function handleSave() {
    if (!project) return;
    const blob = new Blob([serializeProject(project)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${project.name.replace(/\s+/g, "-")}.melodypath.json`; a.click();
    URL.revokeObjectURL(url);
  }
  async function handleLoadFile(file: File) {
    try {
      const parsed = parseProject(JSON.parse(await file.text()));
      if ("errors" in parsed) { setLoadError(parsed.errors.join(" ")); return; }
      setLoadError(null); setVerifyNote(null);
      pending.current = null;
      audio.stop(); job.clear(); setSelected(null);
      setProject(parsed.project);
      setConfig(parsed.project.config);
      setAlgorithm(parsed.project.algorithm);
      // H-21: fuente única de configuración: el tempo importado se refleja en
      // la interfaz, en el audio y en los límites de búsqueda (con los
      // valores por defecto si el archivo no los trae).
      setTempoDraft(String(parsed.project.config.bpm));
      audio.setBpm(parsed.project.config.bpm);
      setLimits({ ...DEFAULT_SEARCH_LIMITS, ...(parsed.project.limits ?? {}) });
      audio.setSequence(parsed.project.melody, parsed.project.config.progression, parsed.project.config.bars * ticksPerBar(parsed.project.config), ticksPerQuarter(parsed.project.config));
      setSelected(0);
    } catch { setLoadError("El archivo no es un JSON válido."); }
  }
  function handleVerify() {
    if (!project) return;
    setVerifyNote(null);
    const request = structuredClone({ config: project.config, algorithm: project.algorithm, limits: project.limits ? { ...DEFAULT_SEARCH_LIMITS, ...project.limits } : limits });
    pending.current = { id: job.run(request), request, intent: "verify", project };
  }
  function handleRestore() {
    if (!project) return;
    try {
      const next = restoreOriginal(project);
      setProject(next);
      audio.setSequence(next.melody, config.progression, config.bars * ticksPerBar(config), ticksPerQuarter(config));
    } catch (error) { setLoadError(error instanceof Error ? error.message : String(error)); }
  }
  /** RF-18: elegir una alternativa la convierte en la melodía mostrada y reproducida. */
  function handleSelectAlternative(index: number) {
    const alt = job.alternatives?.[index];
    if (!alt?.melody) return;
    setSelectedAlternative(index);
    setSelected(0);
    setVerifyNote(null);
    audio.stop();
    audio.setSequence(alt.melody, config.progression, config.bars * ticksPerBar(config), ticksPerQuarter(config));
    // Las alternativas 2 y 3 son óptimas de su problema restringido, no de la
    // configuración original: se guardan sin certificación para no
    // presentarlas como óptimas (la 1 sí conserva la certificación).
    const stored = index === 0 ? alt : { ...alt, optimal: false };
    setProject(createProject({ config, algorithm, limits }, stored));
  }
  /** RF-20: descarga la melodía actual con su acompañamiento como .mid. */
  function handleExportMidi() {
    if (!displayMelody) return;
    // H-21: el MIDI usa el tempo del proyecto vigente (sincronizado con lo
    // escuchado), no un valor viejo de la configuración.
    const bytes = melodyToMidi(displayMelody, project ? project.config : config);
    const blob = new Blob([bytes], { type: "audio/midi" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `melodypath-${(project?.name ?? "melodia").replace(/\s+/g, "-")}.mid`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }

  const currentBar = Math.min(config.bars, Math.floor(audio.tick / ticksPerBar(config)) + 1);
  const currentBeat = Math.min(4, Math.floor((audio.tick % ticksPerBar(config)) / ticksPerQuarter(config)) + 1);

  return <div className="app-shell">
    <header className="topbar">
      <a href="/" className="brand" aria-label="MelodyPath, inicio"><svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true"><rect width="40" height="40" rx="10" fill="currentColor"/><path d="M10 28V15l7 7 7-12v19l7-8" fill="none" stroke="#192015" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg><span>Melody<span className="brand-light">Path</span></span></a>
      <div className="topbar-divider"/><span className="topbar-caption">ESTUDIO DE COMPOSICIÓN</span>
      <div className="local-badge"><span />Sesión local</div>
      <button type="button" className="topbar-open" onClick={() => openProjectRef.current?.click()}>Abrir proyecto</button>
      <input ref={openProjectRef} type="file" accept=".json,application/json" hidden data-testid="open-project-input" onChange={e => { const file = e.target.files?.[0]; if (file) void handleLoadFile(file); e.target.value = ""; }} />
    </header>
    <main>
      <div className="page-heading"><div><div className="eyebrow">DE UNA IDEA A UNA MELODÍA</div><h1>Encuentra tu siguiente frase.</h1><p>Explora el encuentro entre las reglas musicales y tu creatividad.</p></div><div className="workspace-tag"><Icon name="piano"/>Piano acústico<span>4/4</span></div></div>
      <div className="studio-layout">
        <Configuration config={config} onChange={changeConfig} algorithm={algorithm} setAlgorithm={a => { invalidate(); setAlgorithm(a); }} limits={limits} setLimits={l => { invalidate(); setLimits(l); }} busy={job.busy} onGenerate={generate} onCancel={job.cancel} errors={errors}/>
        <div className="workspace">
          <section className="panel sequencer">
            <div className="sequencer-title"><div className="panel-title"><Icon name="music"/><h2>Tu composición</h2></div><span className="pill">{config.bars} {config.bars === 1 ? 'compás' : 'compases'} · {config.bars * ticksPerBar(config)} ticks</span></div>
            <div className="transport">
              <div className="transport-buttons">
                <button className="play-button" aria-label={audio.status === "playing" ? "Pausar" : "Reproducir"} disabled={!displayMelody || audio.status === "loading"} onClick={() => audio.status === "playing" ? audio.pause() : void audio.play()}><Icon name={audio.status === "playing" ? "pause" : "play"} size={22}/></button>
                <button className="icon-button" aria-label="Detener" disabled={!displayMelody} onClick={audio.stop}><Icon name="stop"/></button>
                <button className={`icon-button ${loop ? 'enabled' : ''}`} aria-label="Repetir en bucle" aria-pressed={loop} onClick={() => { setLoop(!loop); audio.setLoop(!loop); }}><Icon name="loop"/></button>
              </div>
              <div className="position" aria-label="Posición musical" data-testid="position">{String(currentBar).padStart(2,'0')}<span>:</span>{String(currentBeat).padStart(2,'0')}<small>COMPÁS · TIEMPO</small></div>
              <label className="tempo"><input aria-label="Tempo en BPM" type="number" min={40} max={240} value={tempoDraft} onChange={e => { setTempoDraft(e.target.value); tempo(+e.target.value); }} onBlur={() => setTempoDraft(String(config.bpm))}/><span>BPM</span></label>
              <div className="transport-spacer"/><label className="master-volume"><Icon name="volume" size={18}/><input aria-label="Volumen general" type="range" min={0} max={1} step={0.01} value={mixer.master} onChange={e => changeMixer({ master: +e.target.value })}/></label>
            </div>
            <div className="progression-header"><span className="section-label">PROGRESIÓN ARMÓNICA</span><span className="muted">Un acorde por compás</span></div>
            <div className="chord-strip">{config.progression.map((c,i) => <div key={i} className="chord-card"><span className="chord-index">{String(i+1).padStart(2,'0')}</span><strong>{c.name}</strong><div className="chord-controls"><select aria-label={`Raíz del acorde ${i+1}`} disabled={job.busy} value={c.root} onChange={e => changeConfig({ ...config, progression: config.progression.map((item,j) => j === i ? chord(+e.target.value, chordQuality(c), i, ticksPerQuarter(config)) : item) })}>{CHORD_NAMES.map((name,pc) => <option key={pc} value={pc}>{name}</option>)}</select><select aria-label={`Tipo del acorde ${i+1}`} disabled={job.busy} value={chordQuality(c)} onChange={e => changeConfig({ ...config, progression: config.progression.map((item,j) => j === i ? chord(c.root, e.target.value as Quality, i, ticksPerQuarter(config)) : item) })}><option value="major">Mayor</option><option value="minor">Menor</option><option value="diminished">Disminuido</option></select></div></div>)}</div>
            <div className="roll-toolbar"><span><i className="track-dot"/>MELODÍA<span className="muted">Edición en el panel Proyecto</span></span><label>Zoom<select aria-label="Zoom del piano roll" value={zoom} onChange={e => setZoom(+e.target.value)}><option value={1}>100%</option><option value={1.5}>150%</option><option value={2}>200%</option></select></label></div>
            <PianoRoll config={config} melody={displayMelody} tick={audio.tick} selected={selected} select={selectNote} zoom={zoom} busy={job.busy} analyses={noteAnalyses} hovered={hovered} onHover={setHovered}/>
            <div className="roll-footer"><span><Icon name="info" size={15}/>{displayMelody ? "Selecciona una nota o un silencio para consultar su costo." : "Las notas aparecerán cuando generes una melodía."}</span><span>{tonicNameFor(config.tonic, config.scale)} {config.scale === 'major' ? 'mayor' : 'menor'} · {noteName(config.minPitch, config.tonic, config.scale)}–{noteName(config.maxPitch, config.tonic, config.scale)}</span></div>
            <div className="inspector" data-testid="inspector">
              <div className="result-strip" aria-label="Resumen del resultado">
                {project && status ? <>
                  <span>Costo original: <strong>{format(project.original?.totalCost ?? undefined, 2)}</strong></span>
                  <span>Costo actual (melodía editable): <strong data-testid="total-cost">{format(status.cost?.total ?? undefined, 2)}</strong></span>
                  <span>{status.validation?.allConstraintsSatisfied ? "Melodía válida" : `Infracción: ${status.warnings.find(w => w.code === "large-interval")?.message ?? status.warnings[0]?.message ?? "la melodía no cumple las restricciones"}`}</span>
                </> : <span>Costo total <strong data-testid="total-cost">{format(displayResult?.totalCost ?? undefined, 2)}</strong></span>}
                <span>Tiempo <strong>{format(stats?.executionTimeMs, 1)} ms</strong></span>
                <span>Expandidos <strong>{format(stats?.expandedStates)}</strong></span>
                <span>Frontera máx. <strong>{format(stats?.maxFrontierSize)}</strong></span>
                {(project ? status?.certifiedOptimal : result?.optimal) && <span className="optimal-badge">ÓPTIMO</span>}
              </div>
              <div className="inspector-tabs" role="tablist" aria-label="Inspector de la composición">
                {([["analisis", "Análisis"], ["metricas", "Métricas"], ["proyecto", "Proyecto"], ["alternativas", "Alternativas"], ["exportar", "Exportar"]] as const).map(([id, label]) => (
                  <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={activeTab === id} aria-controls={`tabpanel-${id}`} className={activeTab === id ? "inspector-tab active" : "inspector-tab"} onClick={() => setActiveTab(id)}>{label}</button>
                ))}
              </div>
              <div className="inspector-body">
                <div role="tabpanel" id="tabpanel-analisis" aria-labelledby="tab-analisis" hidden={activeTab !== "analisis"}>
                  <div className="inspector-block note-panel">
                    <div className="panel-title"><Icon name="piano"/><h2>Nota seleccionada</h2></div>
                    {selectedEvent && breakdown ? <><div className="selected-note"><strong>{selectedEvent.pitch === null ? "Silencio" : noteName(selectedEvent.pitch, config.tonic, config.scale)}</strong><span>{selectedEvent.pitch === null ? "—" : `MIDI ${selectedEvent.pitch}`}<br/>{durationName(selectedEvent.duration, ticksPerQuarter(config))} · {selectedEvent.duration / ticksPerQuarter(config)} tiempos</span><span className="note-cost">{breakdown.total}<small>costo</small></span></div><div className="cost-row"><span>Base <b>{breakdown.base}</b></span><span>Intervalo <b>{breakdown.interval}</b></span><span>Armonía <b>{breakdown.harmony}</b></span><span>Repetición <b>{breakdown.repetition}</b></span><span>Silencio <b>{breakdown.rest}</b></span></div></> : <div className="note-placeholder"><Icon name="music" size={32}/><p>Una nota, parte de una historia.<br/><span>Selecciona una nota en el piano roll.</span></p></div>}
                  </div>
                  <AnalysisPanel analysis={selectedAnalysis} weightedCost={breakdown} />
                </div>
                <div role="tabpanel" id="tabpanel-metricas" aria-labelledby="tab-metricas" hidden={activeTab !== "metricas"}>
                  <div className="inspector-block stats-panel">
                    <div className="panel-title"><Icon name="chart"/><h2>Detrás de la melodía</h2><span className="small-pill">{algorithm === 'astar' ? 'A*' : 'Costo uniforme'}</span></div>
                    <div className="stat-grid">
                      <div><span>{project && status ? "Costo actual (melodía editable)" : "Costo total"}</span><strong>{format(project && status ? status.cost?.total ?? undefined : displayResult?.totalCost ?? undefined, 2)}</strong><small>{project && status ? `Original: ${format(project.original?.totalCost ?? undefined, 2)} · función musical` : "función musical"}</small></div>
                      <div><span>Tiempo de búsqueda</span><strong>{format(stats?.executionTimeMs, 1)}<em>ms</em></strong><small>sin audio ni renderizado</small></div>
                      <div><span>Estados expandidos</span><strong>{format(stats?.expandedStates)}</strong><small>{format(stats?.generatedStates)} sucesores generados</small></div>
                      <div><span>Frontera máxima</span><strong>{format(stats?.maxFrontierSize)}</strong><small>{format(stats?.registeredStates)} estados registrados</small></div>
                    </div>
                    <details className="metrics-details"><summary>Ver todos los contadores</summary><p>Dominados: {format(stats?.discardedDominated)} · Acciones inválidas: {format(stats?.discardedInvalid)} · Extracciones obsoletas: {format(stats?.stalePops)}</p></details>
                  </div>
                  <MetricsPanel metrics={melodyMetrics} />
                </div>
                <div role="tabpanel" id="tabpanel-proyecto" aria-labelledby="tab-proyecto" hidden={activeTab !== "proyecto"}>
                  {project && status ? <><ProjectPanel projectName={project.name} origin={project.origin} certifiedOptimal={status.certifiedOptimal} hasOriginal={!!project.original?.melody} melody={project.melody} config={project.config} warnings={status.warnings} validation={status.validation} selectedIndex={selected} loadError={loadError} canSave={project.melody.length > 0} onSave={handleSave} onLoadFile={(f) => void handleLoadFile(f)} onEdit={handleEdit} onRestoreOriginal={handleRestore} onVerifyOptimality={handleVerify} />{verifyNote && <p className="muted" role="status">{verifyNote}</p>}</> : <><p className="muted">Genera una melodía para abrir el proyecto: editar, guardar y verificar su optimalidad.</p>{loadError && <p className="project-error" role="alert">{loadError}</p>}</>}
                </div>
                <div role="tabpanel" id="tabpanel-alternativas" aria-labelledby="tab-alternativas" hidden={activeTab !== "alternativas"}>
                  {result?.status === "SOLVED" ? <AlternativesPanel alternatives={job.alternatives} selectedIndex={selectedAlternative} busy={job.alternativesBusy} canRequest={!job.busy} onRequest={() => job.runAlternatives({ config, algorithm, limits })} onSelect={handleSelectAlternative} /> : <p className="muted">Genera una melodía para buscar propuestas alternativas con la misma configuración.</p>}
                </div>
                <div role="tabpanel" id="tabpanel-exportar" aria-labelledby="tab-exportar" hidden={activeTab !== "exportar"}>
                  {displayMelody ? <section className="panel alternatives-panel" data-testid="midi-export-panel"><div className="panel-title"><Icon name="music"/><h2>Exportar</h2><span className="small-pill">RF-20</span></div><p className="muted">Descarga la melodía actual con su acompañamiento como archivo MIDI (.mid), con el tempo de la configuración.</p><div className="project-actions"><button type="button" onClick={handleExportMidi}>Exportar MIDI (.mid)</button></div></section> : <p className="muted">Genera una melodía para exportarla como MIDI.</p>}
                </div>
              </div>
            </div>
          </section>

          <div className={`search-status ${job.busy ? 'working' : result?.status === 'SOLVED' ? 'success' : result ? 'notice' : ''}`} role="status" aria-live="polite" data-testid="search-status">
            <div className={job.busy ? 'spinner' : 'status-icon'}>{!job.busy && <Icon name={result?.status === 'SOLVED' ? 'check' : 'info'} size={19}/>}</div>
            <div><strong>{job.busy ? 'Explorando posibilidades…' : result ? messages[result.status].title : 'Listo para explorar'}</strong><p>{job.busy ? `${format(stats?.expandedStates)} estados expandidos. La interfaz sigue disponible.` : result ? messages[result.status].detail : 'Empieza con un compás y descubre cómo cambia la melodía al ajustar las reglas.'}</p>{result?.errors?.map(e => <p key={e}>{e}</p>)}{result?.limitReason && <small>Presupuesto alcanzado: {({ time: 'tiempo', expanded: 'expansiones', generated: 'sucesores', registered: 'estados registrados', frontier: 'frontera' })[result.limitReason]}</small>}</div>
          </div>

          <section className="panel mixer-panel"><div className="panel-title"><Icon name="volume"/><h2>Mezcla</h2></div><div className="mixer-tracks">{(['melody','harmony'] as const).map(track => {
            const muteKey = track === 'melody' ? 'muteMelody' : 'muteHarmony';
            const name = track === 'melody' ? 'Melodía' : 'Acompañamiento';
            return <div className="mixer-track" key={track}><i className={`track-dot ${track}`} /><span>{name}</span><button aria-label={`Silenciar ${name.toLowerCase()}`} aria-pressed={mixer[muteKey]} className={mixer[muteKey] ? 'mute active' : 'mute'} onClick={() => changeMixer({ [muteKey]: !mixer[muteKey] })}>M</button><input type="range" aria-label={`Volumen de ${name.toLowerCase()}`} min={0} max={1} step={0.01} value={mixer[track]} onChange={e => changeMixer({ [track]: +e.target.value })}/><output>{Math.round(mixer[track]*100)}%</output></div>;
          })}</div><span className="audio-state" role="status" data-testid="audio-state">{audio.error ?? ({ loading: 'Cargando piano…', playing: 'Reproduciendo', paused: 'En pausa', stopped: 'Piano local' })[audio.status]}</span></section>
        </div>
      </div>
      <footer><span>MelodyPath <span className="footer-separator">/</span> Componer también es explorar.</span><a href="/samples/piano/ATTRIBUTION.txt" target="_blank" rel="noreferrer">Piano: Alexander Holm · CC BY 3.0</a></footer>
    </main>
  </div>;
}

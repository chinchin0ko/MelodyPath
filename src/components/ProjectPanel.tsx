import { useRef, useState } from "react";
import type { MusicalEvent, SearchConfig, SolutionValidation } from "../types/search.js";
import type { MelodyWarning, ProjectOrigin } from "../core/project/project.js";
import type { EditOperation, EditResult } from "../core/project/editing.js";
import { durationName, ticksPerQuarter } from "../core/music/rhythm.js";
import { noteName } from "../ui/music.js";

// Panel de proyecto (E3, H-05 / P1-03 y P1-04; v1.1 §12.3–12.5).
// Solo presenta estado y dispara callbacks: la lógica vive en
// core/project (modelo, validación, persistencia) y core/project/editing.
// La integración en App.tsx la hace el coordinador (ver snippet en el
// reporte del grupo P1-editor); este componente no toca el buscador.

export interface ProjectPanelProps {
  projectName: string;
  origin: ProjectOrigin;
  certifiedOptimal: boolean;
  /** false si el proyecto no tiene resultado original que restaurar. */
  hasOriginal: boolean;
  melody: MusicalEvent[];
  config: SearchConfig;
  warnings: MelodyWarning[];
  validation: SolutionValidation | null;
  selectedIndex: number | null;
  loadError: string | null;
  /** false cuando no hay melodía que guardar. */
  canSave: boolean;
  /** Descargar el proyecto como JSON (el padre serializa y descarga). */
  onSave: () => void;
  /** Importar un archivo .json (el padre lo lee y valida con parseProject). */
  onLoadFile: (file: File) => void;
  /** Aplica una operación de edición; devuelve ok/error para mostrarlo aquí. */
  onEdit: (op: EditOperation) => EditResult;
  /** Volver a la melodía original certificada, sin cambios. */
  onRestoreOriginal: () => void;
  /** Volver a ejecutar la búsqueda para re-verificar la optimalidad. */
  onVerifyOptimality: () => void;
}

export function ProjectPanel(props: ProjectPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const selected = props.selectedIndex !== null ? props.melody[props.selectedIndex] ?? null : null;
  const badge = props.certifiedOptimal
    ? "ÓPTIMO CERTIFICADO"
    : props.origin === "generated"
      ? "GENERADA · SIN VERIFICAR"
      : "EDITADA · SIN CERTIFICACIÓN DE OPTIMALIDAD";

  function run(op: EditOperation) {
    const result = props.onEdit(op);
    setEditError(result.ok ? null : result.error);
  }

  return <section className="panel project-panel" data-testid="project-panel">
    <div className="panel-title"><h2>Proyecto</h2><span className="small-pill">{badge}</span></div>
    <p className="muted">{props.projectName} · {props.melody.length} eventos · {props.origin === "generated" ? "Melodía generada por el buscador" : props.certifiedOptimal ? "Melodía editada con optimalidad verificada" : "Melodía editada: la certificación de optimalidad no se conserva"}</p>
    <div className="project-actions">
      <button type="button" disabled={!props.canSave} onClick={props.onSave}>Guardar proyecto (.json)</button>
      <button type="button" onClick={() => fileRef.current?.click()}>Abrir proyecto</button>
      <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={e => {
        const file = e.target.files?.[0];
        if (file) props.onLoadFile(file);
        e.target.value = "";
      }} />
      <button type="button" disabled={!props.hasOriginal} onClick={props.onRestoreOriginal}>Restaurar original</button>
      <button type="button" disabled={props.certifiedOptimal} onClick={props.onVerifyOptimality}>Verificar optimalidad</button>
    </div>
    {props.loadError && <p className="project-error" role="alert">{props.loadError}</p>}
    {props.validation && !props.validation.allConstraintsSatisfied && (
      <p className="project-error" role="alert">La melodía actual no cumple todas las restricciones R-01–R-13. El costo recalculado no es el de una solución válida.</p>
    )}
    <div className="project-warnings">
      <span className="section-label">ADVERTENCIAS MUSICALES</span>
      {props.warnings.length === 0
        ? <p className="muted">Sin advertencias: la melodía cumple las reglas configuradas.</p>
        : <ul>{props.warnings.map((w, i) => <li key={i}>{w.eventIndex !== null ? `Evento ${w.eventIndex + 1}: ` : ""}{w.message}</li>)}</ul>}
    </div>
    {selected && props.selectedIndex !== null && (
      <div className="project-editor" key={props.selectedIndex}>
        <span className="section-label">EDITAR EVENTO {props.selectedIndex + 1}</span>
        <p className="muted">{selected.pitch === null ? `Silencio · ${durationName(selected.duration, ticksPerQuarter(props.config))} · inicio ${selected.start}` : `${noteName(selected.pitch, props.config.tonic, props.config.scale)} (MIDI ${selected.pitch}) · ${durationName(selected.duration, ticksPerQuarter(props.config))} · inicio ${selected.start}`}</p>
        {selected.pitch !== null && <>
          <label>Altura (MIDI 0–127)<input aria-label="Altura MIDI" type="number" min={0} max={127} defaultValue={selected.pitch} onBlur={e => {
            const value = +e.target.value;
            if (Number.isInteger(value) && value !== selected.pitch) run({ type: "pitch", index: props.selectedIndex!, pitch: value });
          }} /></label>
          <label>Duración<select aria-label="Duración" defaultValue={selected.duration} onChange={e => run({ type: "duration", index: props.selectedIndex!, duration: +e.target.value })}>
            {[...new Set([...props.config.allowedDurations, selected.duration])].sort((a, b) => a - b).map(d => <option key={d} value={d}>{durationName(d, ticksPerQuarter(props.config))} ({d} ticks)</option>)}
          </select></label>
          <label>Insertar silencio tras<input aria-label="Primera parte en ticks" type="number" min={1} max={selected.duration - 1} defaultValue={Math.min(4, selected.duration - 1)} /> ticks de nota <button type="button" onClick={e => {
            const input = (e.currentTarget.parentElement?.querySelector("input") as HTMLInputElement | null);
            if (input) run({ type: "split-rest", index: props.selectedIndex!, firstDuration: +input.value });
          }}>Insertar silencio</button></label>
        </>}
        <label>Mover a inicio (ticks)<input aria-label="Nuevo inicio en ticks" type="number" min={0} defaultValue={selected.start} onBlur={e => {
          const value = +e.target.value;
          if (Number.isInteger(value) && value !== selected.start) run({ type: "move", index: props.selectedIndex!, newStart: value });
        }} /></label>
        {selected.pitch !== null && <button type="button" onClick={() => run({ type: "delete", index: props.selectedIndex! })}>Eliminar nota (queda un silencio)</button>}
        {editError && <p className="project-error" role="alert">{editError}</p>}
        <p className="muted">Las advertencias no bloquean la edición ni la reproducción; los bloqueos estructurales (superposición, cruces de compás) sí.</p>
      </div>
    )}
    {!selected && <p className="muted">Selecciona un evento en el piano roll para editarlo.</p>}
  </section>;
}

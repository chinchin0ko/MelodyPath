/**
 * Panel didáctico por nota (H-01 / RF-12, RF-13; H-19).
 *
 * Solo recibe datos por props: el análisis descriptivo (independiente
 * de los pesos) y, por separado, el desglose de costo ponderado de A*.
 * No importa el motor de búsqueda ni App.tsx.
 * H-19: el nombre del grado viene del análisis (en menor natural el VII
 * es subtónica, no sensible) y una nota ajena al acorde se muestra como
 * tal, sin atribuirle una función armónica.
 */
import type { CostBreakdown } from "../types/search.js";
import type { NoteAnalysis } from "../core/analysis/analysis.js";

interface Props {
  /** Análisis de la nota seleccionada, o null si no hay selección. */
  analysis: NoteAnalysis | null;
  /** Costo ponderado de la nota (A*), presentado POR SEPARADO del análisis. */
  weightedCost?: CostBreakdown | null;
}

export function AnalysisPanel({ analysis, weightedCost }: Props) {
  return <section className="panel analysis-panel" aria-label="Análisis de la nota">
    <div className="panel-title"><h2>Análisis de la nota</h2></div>
    {!analysis && <p className="muted">Selecciona una nota en el piano roll para ver su análisis interválico y armónico.</p>}
    {analysis && <>
      <div className="analysis-note">
        <strong>{analysis.name}</strong>
        <span>{analysis.isRest ? "Silencio" : `MIDI ${analysis.pitch}`} · {analysis.rhythmic.durationLabel} · compás {analysis.rhythmic.bar}, tiempo {analysis.rhythmic.beat}</span>
      </div>
      {!analysis.isRest && <dl className="analysis-list">
        <div><dt>Intervalo desde la nota anterior</dt><dd>{analysis.interval ? `${analysis.interval.name} ${analysis.interval.direction} · ${analysis.interval.semitones} semitonos` : "Primera nota: sin intervalo previo"}</dd></div>
        <div><dt>Grado tonal</dt><dd>{analysis.degreeRoman ? `Grado ${analysis.degreeRoman}${analysis.degreeName ? ` (${analysis.degreeName})` : ""}` : "Fuera de la escala (nota cromática)"}</dd></div>
        <div><dt>Función en el acorde</dt><dd>{analysis.chordRole ?? "Ajena al acorde"}</dd></div>
        <div><dt>Pertenencia armónica</dt><dd>{analysis.harmonicMembership}</dd></div>
        {analysis.melodicRole && <div><dt>Recurso melódico</dt><dd>{analysis.melodicRole}</dd></div>}
        <div><dt>Contexto rítmico</dt><dd>{analysis.rhythmic.strongBeat ? "Tiempo fuerte" : "Tiempo débil"} · {analysis.rhythmic.beats} {analysis.rhythmic.beats === 1 ? "tiempo" : "tiempos"}</dd></div>
      </dl>}
      <p className="muted">Los recursos melódicos son una interpretación aproximada: los vecinos se analizan bajo el acorde de la nota seleccionada, incluso si cambia la armonía.</p>
      <p className="analysis-explanation">{analysis.explanation}</p>
      {weightedCost && <p className="muted"><small>Costo ponderado de A* (por separado, no explica la decisión): base {weightedCost.base} · intervalo {weightedCost.interval} · armonía {weightedCost.harmony} · repetición {weightedCost.repetition} · total {weightedCost.total}. La elección de la nota depende del costo global de toda la melodía, no solo de este costo local.</small></p>}
    </>}
  </section>;
}

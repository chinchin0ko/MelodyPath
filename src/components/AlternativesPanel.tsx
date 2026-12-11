import type { SearchResult } from "../types/search.js";

// Panel de propuestas alternativas (RF-18, P3-01; v1.1: opcional posterior).
// Solo presenta las alternativas y dispara callbacks: la búsqueda vive en
// core/search/alternatives y corre en el Worker. La primera es la óptima
// (costo mínimo); las demás son soluciones válidas de mayor costo y se
// marcan como alternativas, nunca como óptimas.

export interface AlternativesPanelProps {
  alternatives: SearchResult[] | null;
  selectedIndex: number;
  busy: boolean;
  /** false cuando aún no hay una melodía generada sobre la que proponer. */
  canRequest: boolean;
  onRequest: () => void;
  onSelect: (index: number) => void;
}

export function AlternativesPanel(props: AlternativesPanelProps) {
  return <section className="panel alternatives-panel" data-testid="alternatives-panel">
    <div className="panel-title"><h2>Propuestas alternativas</h2><span className="small-pill">RF-18</span></div>
    <p className="muted">Hasta 3 melodías válidas para la misma configuración, ordenadas por costo. Solo la primera es la óptima; las demás son alternativas de mayor costo.</p>
    <div className="project-actions">
      <button type="button" disabled={!props.canRequest || props.busy} onClick={props.onRequest}>
        {props.busy ? "Buscando alternativas…" : "Buscar alternativas"}
      </button>
    </div>
    {props.alternatives && props.alternatives.length === 0 && (
      <p className="muted" role="status">No se encontró ninguna alternativa distinta con esta configuración.</p>
    )}
    {props.alternatives && props.alternatives.length > 0 && (
      <div className="project-actions" aria-label="Alternativas">
        {props.alternatives.map((alt, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={props.selectedIndex === i}
            onClick={() => props.onSelect(i)}
          >
            Alternativa {i + 1}{i === 0 ? " · Óptima" : " · Alternativa"} · costo {alt.totalCost ?? "—"}
          </button>
        ))}
      </div>
    )}
  </section>;
}

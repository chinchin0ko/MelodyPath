/**
 * Panel de métricas de la melodía completa (H-04 / RF-15).
 *
 * Solo recibe el resultado de `analyzeMelody()` por props.
 * No importa el motor de búsqueda ni App.tsx.
 */
import type { MelodyMetrics } from "../core/analysis/metrics.js";

interface Props {
  /** Métricas de la melodía completa, o null si aún no hay melodía. */
  metrics: MelodyMetrics | null;
}

export function MetricsPanel({ metrics }: Props) {
  return <section className="panel metrics-panel" aria-label="Métricas de la melodía">
    <div className="panel-title"><h2>Métricas de la melodía</h2></div>
    {!metrics && <p className="muted">Genera una melodía para ver sus métricas musicales.</p>}
    {metrics && <div className="stat-grid">
      <div><span>Notas</span><strong>{metrics.totalNotes}</strong><small>{metrics.totalRests} {metrics.totalRests === 1 ? "silencio" : "silencios"}</small></div>
      <div><span>Alturas distintas</span><strong>{metrics.distinctPitches}</strong><small>{metrics.distinctDurations} duraciones distintas</small></div>
      <div><span>Semitonos acumulados</span><strong>{metrics.totalSemitones}</strong><small>sin ponderar</small></div>
      <div><span>Salto máximo</span><strong>{metrics.maxInterval}</strong><small>semitonos · ámbito {metrics.rangeSemitones}</small></div>
      <div><span>Densidad media</span><strong>{metrics.averageNotesPerBar.toFixed(1)}</strong><small>notas por compás · {metrics.notesPerBar.join(" · ")}</small></div>
      <div><span>Duración media</span><strong>{metrics.averageDurationBeats.toFixed(2)}</strong><small>tiempos por nota</small></div>
      <div><span>Compatibilidad armónica</span><strong>{metrics.harmonicCompatibility === null ? "—" : `${Math.round(metrics.harmonicCompatibility * 100)}%`}</strong><small>notas dentro del acorde activo</small></div>
      <div><span>Duración total</span><strong>{metrics.totalDurationTicks}</strong><small>ticks</small></div>
    </div>}
  </section>;
}

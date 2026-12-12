import { useEffect, useRef, useState } from "react";
import type { SearchRequest, SearchResult, SearchStatistics } from "../types/search.js";
import type { SearchWorkerResponse } from "../types/worker.js";
import { MAX_ALTERNATIVES } from "../core/search/alternatives.js";

export function useSearch() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [resultRequestId, setResultRequestId] = useState<number | null>(null);
  const [progress, setProgress] = useState<SearchStatistics | null>(null);
  const [alternatives, setAlternatives] = useState<SearchResult[] | null>(null);
  const [alternativesBusy, setAlternativesBusy] = useState(false);
  const worker = useRef<Worker | null>(null);
  const altWorker = useRef<Worker | null>(null);
  const id = useRef(0);
  const active = useRef<SearchRequest | null>(null);
  const latestProgress = useRef<SearchStatistics | null>(null);
  const terminate = () => { id.current++; worker.current?.terminate(); worker.current = null; };
  useEffect(() => () => { id.current++; worker.current?.terminate(); altWorker.current?.terminate(); }, []);
  function clear() {
    terminate(); altWorker.current?.terminate(); altWorker.current = null;
    active.current = null; latestProgress.current = null;
    setBusy(false); setResult(null); setResultRequestId(null); setProgress(null);
    setAlternatives(null); setAlternativesBusy(false);
  }
  function end(status: "ERROR" | "CANCELLED", errors?: string[]) {
    const algorithm = active.current?.algorithm ?? null;
    setResultRequestId(id.current);
    terminate(); setBusy(false);
    setResult({ status, algorithm, ticksPerQuarter: active.current?.config.ticksPerQuarter ?? 2, optimal: false, totalCost: null, melody: null, costBreakdown: null,
      statistics: latestProgress.current, validation: null, errors });
  }
  function run(request: SearchRequest) {
    clear(); setAlternatives(null); active.current = structuredClone(request); setBusy(true);
    const requestId = id.current;
    try {
      const instance = new Worker(new URL("../workers/search.worker.ts", import.meta.url), { type: "module" });
      worker.current = instance;
      instance.onmessage = (event: MessageEvent<SearchWorkerResponse>) => {
        if (event.data.requestId !== id.current) return;
        if (event.data.type === "PROGRESS") {
          latestProgress.current = event.data.statistics; setProgress(event.data.statistics);
        } else if (event.data.type === "SEARCH_RESULT") {
          setResultRequestId(requestId); setResult(event.data.result); setBusy(false); instance.terminate(); worker.current = null;
        }
      };
      instance.onerror = () => { if (id.current === requestId) end("ERROR", ["No se pudo ejecutar el motor de búsqueda."]); };
      instance.onmessageerror = () => { if (id.current === requestId) end("ERROR", ["No se pudo leer la respuesta del motor."]); };
      instance.postMessage({ type: "START_SEARCH", requestId, request: active.current });
    } catch (error) { end("ERROR", [error instanceof Error ? error.message : String(error)]); }
    return requestId;
  }
  /** Genera hasta 3 alternativas en un Worker aparte (RF-18): no bloquea la interfaz ni la búsqueda principal. */
  function runAlternatives(request: SearchRequest, count: number = MAX_ALTERNATIVES) {
    altWorker.current?.terminate();
    setAlternatives(null); setAlternativesBusy(true);
    const requestId = id.current;
    try {
      const instance = new Worker(new URL("../workers/search.worker.ts", import.meta.url), { type: "module" });
      altWorker.current = instance;
      instance.onmessage = (event: MessageEvent<SearchWorkerResponse>) => {
        if (event.data.requestId !== id.current) return;
        if (event.data.type === "ALTERNATIVES_RESULT") {
          setAlternatives(event.data.results); setAlternativesBusy(false);
          instance.terminate(); altWorker.current = null;
        }
      };
      instance.onerror = () => { if (id.current === requestId) setAlternativesBusy(false); };
      instance.onmessageerror = () => { if (id.current === requestId) setAlternativesBusy(false); };
      instance.postMessage({ type: "START_ALTERNATIVES", requestId, request: structuredClone(request), count });
    } catch { setAlternativesBusy(false); }
  }
  return { busy, result, resultRequestId, progress, run, clear, cancel: () => end("CANCELLED"), alternatives, alternativesBusy, runAlternatives };
}

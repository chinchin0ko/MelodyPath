import { search } from "../core/search/search.js";
import { searchAlternatives } from "../core/search/alternatives.js";
import type { SearchWorkerRequest, SearchWorkerResponse } from "../types/worker.js";

self.onmessage = (event: MessageEvent<SearchWorkerRequest>) => {
  const { type, requestId } = event.data;
  const send = (message: SearchWorkerResponse) => self.postMessage(message);
  if (type === "START_ALTERNATIVES") {
    const results = searchAlternatives(event.data.request, {
      count: event.data.count,
      onProgress: statistics => send({ type: "PROGRESS", requestId, statistics }),
    });
    send({ type: "ALTERNATIVES_RESULT", requestId, results });
    return;
  }
  if (type !== "START_SEARCH") return;
  const result = search(event.data.request, { onProgress: statistics => send({ type: "PROGRESS", requestId, statistics }) });
  send({ type: "SEARCH_RESULT", requestId, result });
};

import { search } from "../core/search/search.js";
import type { SearchWorkerRequest, SearchWorkerResponse } from "../types/worker.js";

self.onmessage = (event: MessageEvent<SearchWorkerRequest>) => {
  const { type, requestId, request } = event.data;
  if (type !== "START_SEARCH") return;
  const send = (message: SearchWorkerResponse) => self.postMessage(message);
  const result = search(request, { onProgress: statistics => send({ type: "PROGRESS", requestId, statistics }) });
  send({ type: "SEARCH_RESULT", requestId, result });
};

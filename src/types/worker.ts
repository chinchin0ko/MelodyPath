import type { SearchRequest, SearchResult, SearchStatistics } from "./search.js";
export type SearchWorkerRequest =
  | { type: "START_SEARCH"; requestId: number; request: SearchRequest }
  | { type: "START_ALTERNATIVES"; requestId: number; request: SearchRequest; count: number };
export type SearchWorkerResponse =
  | { type: "PROGRESS"; requestId: number; statistics: SearchStatistics }
  | { type: "SEARCH_RESULT"; requestId: number; result: SearchResult }
  | { type: "ALTERNATIVES_RESULT"; requestId: number; results: SearchResult[] };

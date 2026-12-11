import type { SearchRequest, SearchResult, SearchStatistics } from "./search.js";
export interface SearchWorkerRequest { type: "START_SEARCH"; requestId: number; request: SearchRequest }
export type SearchWorkerResponse =
  | { type: "PROGRESS"; requestId: number; statistics: SearchStatistics }
  | { type: "SEARCH_RESULT"; requestId: number; result: SearchResult };

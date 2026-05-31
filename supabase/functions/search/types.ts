// Runtime ports for the `search` edge function (GET /search). Pure types so
// handlers.ts typechecks under `tsc -p functions/tsconfig.json` (ACCEPTANCE
// P6s) — no `any`, no Deno-only imports. The relevance + visibility live in the
// 0027 search_* SECURITY DEFINER SQL functions; the gateway rpc-calls them and
// hydrates ranking creator/preview. Live provider search-by-query is the
// ProviderSearcher (runtime.ts, excluded from tsc).

import type { Captor } from '@legible/analytics';
import type {
  ExternalItemResult,
  PersonResult,
  RankingResult,
  SearchItemResult,
} from '@legible/types';

export interface AuthedUser {
  id: string;
}

export interface SearchDbGateway {
  searchPeople(viewer: string, q: string, limit: number): Promise<PersonResult[]>;
  searchLists(viewer: string, q: string, limit: number): Promise<RankingResult[]>;
  searchTitles(viewer: string, q: string, limit: number): Promise<SearchItemResult[]>;
  searchPlaces(viewer: string, q: string, limit: number): Promise<SearchItemResult[]>;
}

export interface ProviderSearcher {
  /**
   * Live provider search-by-query for the non-blocking external fallback
   * (project I4). Only Titles/Places fall back. Degrades to `[]` when provider
   * keys are absent / a provider errors (the local results already rendered).
   */
  searchExternal(tab: 'titles' | 'places', q: string): Promise<ExternalItemResult[]>;
}

export interface SearchContext {
  user: AuthedUser | null;
  db: SearchDbGateway;
  providers: ProviderSearcher;
  captor: Captor;
}

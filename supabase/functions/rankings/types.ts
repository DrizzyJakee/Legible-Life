// Runtime ports for the `rankings` edge function (create / edit / reorder /
// detail / make-my-version / hub). Pure types so handlers.ts typechecks under
// `tsc -p functions/tsconfig.json` — no `any`, no Deno-only imports. The
// transactional reorder, the clone, the hub scoping, and the created_list event
// live in the 0028/0029 SQL (trigger + SECURITY DEFINER functions); the gateway
// (runtime.ts, tsc-excluded) rpc-calls them and hydrates DTOs.

import type { Captor } from '@legible/analytics';
import type {
  Category,
  ListsHubTab,
  RankingDetail,
  RankingSummary,
  Visibility,
} from '@legible/types';

export interface AuthedUser {
  id: string;
}

export interface RankingItemInputArg {
  itemId: string;
  note?: string;
}

export interface CreateRankingArgs {
  userId: string;
  title: string;
  description?: string;
  category?: Category;
  visibility: Visibility;
  coverMediaAssetId?: string;
  items: RankingItemInputArg[];
}

export interface UpdateRankingArgs {
  title?: string;
  description?: string;
  category?: Category;
  visibility?: Visibility;
  coverMediaAssetId?: string;
}

export type CreateRankingResult =
  | {
      status: 'created';
      rankingId: string;
      isFirstList: boolean;
      itemCount: number;
      visibility: Visibility;
      category: Category | null;
    }
  | { status: 'forbidden' };

/** Owner-gated write outcome. */
export type WriteResult = 'ok' | 'forbidden' | 'not_found';

/** Reorder outcome — `invalid` is a non-permutation body. */
export type ReorderResult = 'ok' | 'forbidden' | 'invalid' | 'not_found';

export type MakeMyVersionResult =
  | { status: 'created'; rankingId: string }
  | { status: 'forbidden' }
  | { status: 'not_found' };

export interface RankingsDbGateway {
  createRanking(args: CreateRankingArgs): Promise<CreateRankingResult>;
  /** null = not found OR not viewable (visibility-scoped via can_view_target). */
  getDetail(viewerId: string, rankingId: string): Promise<RankingDetail | null>;
  updateRanking(
    viewerId: string,
    rankingId: string,
    fields: UpdateRankingArgs,
  ): Promise<WriteResult>;
  deleteRanking(viewerId: string, rankingId: string): Promise<WriteResult>;
  addItems(viewerId: string, rankingId: string, items: RankingItemInputArg[]): Promise<WriteResult>;
  reorder(viewerId: string, rankingId: string, itemIds: string[]): Promise<ReorderResult>;
  makeMyVersion(viewerId: string, sourceId: string): Promise<MakeMyVersionResult>;
  hub(viewerId: string, tab: ListsHubTab, limit: number): Promise<RankingSummary[]>;
  featuredByLegible(viewerId: string, limit: number): Promise<RankingSummary[]>;
}

export interface RankingsContext {
  user: AuthedUser | null;
  db: RankingsDbGateway;
  analytics: Captor;
}

// Concrete Supabase-backed implementations of the accolades ports. EXCLUDED from
// `tsc -p functions/tsconfig.json` (Deno + supabase-js runtime only); exercised
// by the manual `M-accolades-e2e` check + `test:functions-boot`. Types are loose
// here — the typechecked contract is in ./types.ts and ./handlers.ts. The
// XP/level/percentile logic is the 0031 SECURITY DEFINER SQL functions; this file
// rpc-calls them and shapes the DTOs (the search.runtime "SQL rows -> DTO" pattern).

import { createClient } from 'npm:@supabase/supabase-js@2';

import type { AccoladeDetail, AccoladeOverview } from '@legible/types';

import type { AccoladesDbGateway, AuthedUser } from './types.ts';

type SupabaseClient = ReturnType<typeof createClient>;

export async function getUserFromRequest(
  req: Request,
  supabaseUrl: string,
  serviceKey: string,
): Promise<AuthedUser | null> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return null;
  const token = authHeader.replace(/^Bearer\s+/i, '');
  const client = createClient(supabaseUrl, serviceKey);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id };
}

export function makeAccoladesDbGateway(client: SupabaseClient): AccoladesDbGateway {
  async function overviewFor(viewer: string, targetId: string): Promise<AccoladeOverview> {
    const { data: rows, error } = await client.rpc('accolade_overview', {
      p_viewer: viewer,
      p_target: targetId,
    });
    if (error) throw error;
    const items = ((rows ?? []) as any[]).map((r) => ({
      family: r.family,
      name: r.name,
      ...(r.icon_key ? { iconKey: r.icon_key } : {}),
      level: r.level,
      maxLevel: r.max_level,
      earned: r.earned,
      progress: r.progress,
      threshold: r.threshold,
    }));
    const totalEarned = items.filter((i) => i.earned).reduce((s, i) => s + i.level, 0);

    const { data: pctRows } = await client.rpc('accolade_percentiles', { p_target: targetId });
    const p = ((pctRows ?? []) as any[])[0] ?? {};
    return {
      items,
      totalEarned,
      allPct: p.all_pct != null ? Number(p.all_pct) : null,
      friendsPct: p.friends_pct != null ? Number(p.friends_pct) : null,
    };
  }

  return {
    async getOverview(viewer: string, targetId: string): Promise<AccoladeOverview> {
      return overviewFor(viewer, targetId);
    },

    async getOverviewByUsername(
      viewer: string,
      username: string,
    ): Promise<AccoladeOverview | null> {
      const { data: prof } = await client
        .from('profiles')
        .select('id')
        .eq('username', username)
        .maybeSingle();
      if (!prof) return null;
      return overviewFor(viewer, (prof as any).id);
    },

    async getDetail(
      viewer: string,
      targetId: string,
      family: string,
    ): Promise<AccoladeDetail | null> {
      const { data, error } = await client.rpc('accolade_detail', {
        p_viewer: viewer,
        p_target: targetId,
        p_family: family,
      });
      if (error) throw error;
      const row = ((data ?? []) as any[])[0];
      if (!row) return null;
      return {
        family: row.family,
        name: row.name,
        ...(row.icon_key ? { iconKey: row.icon_key } : {}),
        level: row.level,
        maxLevel: row.max_level,
        progress: row.progress,
        threshold: row.threshold,
        requirements: row.requirements ?? [],
        recentMilestones: row.recent_milestones ?? [],
        nextLevelReward: row.next_level_reward,
      };
    },
  };
}

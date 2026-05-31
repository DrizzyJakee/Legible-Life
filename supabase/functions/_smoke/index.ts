// Phase 1 edge function smoke stub. Proves that the supabase/functions
// Deno runtime can import the workspace's shared types and Zod validators
// via the import map declared in supabase/functions/deno.json.
//
// This function is NOT deployed in Phase 1. It is a static asset whose
// purpose is to (a) compile under Deno and (b) demonstrate cross-workspace
// type sharing. The first real edge function lands in Phase 2 (media
// upload pipeline).
//
// ACCEPTANCE link: P1u.

import type { Visibility } from '@legible/types';
import { VisibilitySchema } from '@legible/validators';

/**
 * Returns a JSON-encoded smoke response that proves the runtime parsed both
 * the type import and the runtime schema import.
 */
function smoke(visibility: Visibility): { ok: true; visibility: Visibility } {
  // Re-validate the input through the shared Zod schema so the runtime
  // import is exercised (not only the type import).
  const parsed: Visibility = VisibilitySchema.parse(visibility);
  return { ok: true, visibility: parsed };
}

// Deno.serve is the Supabase Edge Function entry point.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const Deno: { serve: (handler: (req: Request) => Response | Promise<Response>) => any };

Deno.serve((_req: Request) => {
  const payload = smoke('public');
  return new Response(JSON.stringify(payload), {
    headers: { 'content-type': 'application/json' },
  });
});

export { smoke };

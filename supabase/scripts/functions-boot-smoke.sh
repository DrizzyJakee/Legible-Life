#!/usr/bin/env bash
# Proves every edge function present in supabase/functions/ boots its Deno
# worker with no module-resolution error — the regression that 503'd every
# function call when @legible/* lived outside the mounted functions dir.
#
# Served with `supabase functions serve --no-verify-jwt`: the platform JWT gate
# returns 401 BEFORE a worker boots, so without bypassing it an unauthenticated
# request can't distinguish a fixed function from a broken one. We bypass it and
# inspect the serve log for boot errors per function.
#
# Requires the local stack up (M-supabase-services-up).
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
FUNCTIONS_DIR="$REPO_ROOT/supabase/functions"
BASE="http://127.0.0.1:54321/functions/v1"
BOOT_ERR_RE='InvalidWorkerCreation|Module not found|worker boot error|failed to create the graph|failed to bootstrap'

# 1. Stack must be up.
if ! curl -fsS -o /dev/null "http://127.0.0.1:54321/functions/v1/" 2>/dev/null \
  && ! docker ps --format '{{.Names}}' 2>/dev/null | grep -q supabase_kong; then
  echo "FAIL: local Supabase stack is not reachable on :54321." >&2
  echo "      Start it with: supabase stop && supabase start" >&2
  exit 1
fi

LOG="$(mktemp -t fnboot.XXXXXX)"
SERVE_PID=""
cleanup() { [ -n "$SERVE_PID" ] && kill "$SERVE_PID" 2>/dev/null || true; rm -f "$LOG"; }
trap cleanup EXIT

# 2. Serve all functions with the JWT gate disabled (CLI bundles its own Deno).
( cd "$REPO_ROOT" && supabase functions serve --no-verify-jwt >"$LOG" 2>&1 ) &
SERVE_PID=$!
disown 2>/dev/null || true  # drop from job table so cleanup kill is silent

# 3. Wait until serving (or the serve process dies).
ready=0
for _ in $(seq 1 60); do
  if grep -qiE 'Serving functions on' "$LOG"; then ready=1; break; fi
  if ! kill -0 "$SERVE_PID" 2>/dev/null; then break; fi
  sleep 1
done
if [ "$ready" -ne 1 ]; then
  echo "FAIL: 'supabase functions serve' did not become ready. Serve log:" >&2
  cat "$LOG" >&2
  exit 1
fi
sleep 2  # let the runtime settle before the first request

# 4. Hit each function; attribute new log lines to it and scan for boot errors.
fail=0
checked=0
for dir in "$FUNCTIONS_DIR"/*/; do
  name="$(basename "$dir")"
  # The Supabase runtime does not serve `_`/`.`-prefixed dirs (e.g. _shared,
  # _smoke) — they're shared code / stubs, not deployable functions. Skip them.
  case "$name" in _* | .*) continue ;; esac
  checked=$((checked + 1))

  before="$(wc -l <"$LOG")"
  code="$(curl -s -o /dev/null -w '%{http_code}' -X GET "$BASE/$name/" || echo 000)"
  sleep 1
  new="$(sed -n "$((before + 1)),\$p" "$LOG")"

  if printf '%s' "$new" | grep -qiE "$BOOT_ERR_RE" || [ "$code" = "503" ]; then
    echo "  ✗ $name — worker FAILED to boot (HTTP $code)"
    printf '%s\n' "$new" | grep -iE "$BOOT_ERR_RE" | sed 's/^/      /' | head -4
    fail=1
  elif printf '%s' "$new" | grep -qF "serving the request with supabase/functions/$name"; then
    # Positive proof: the runtime logged that it booted a worker for this fn.
    echo "  ✓ $name — booted (HTTP $code)"
  else
    echo "  ✗ $name — could NOT confirm boot: no 'serving the request' log line (HTTP $code)"
    fail=1
  fi
done

if [ "$checked" -eq 0 ]; then
  echo "FAIL: no functions found under $FUNCTIONS_DIR" >&2
  exit 1
fi
if [ "$fail" -ne 0 ]; then
  echo "FAIL: at least one edge function failed to boot." >&2
  exit 1
fi
echo "PASS: all $checked edge functions booted with no module-resolution error."

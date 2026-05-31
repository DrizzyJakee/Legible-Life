// Vendors the shared workspace packages the edge functions import into
// `supabase/functions/_shared/<pkg>/`, so they resolve INSIDE the only
// directory the edge-runtime container bind-mounts (`supabase/functions`).
//
// Deno requires explicit `.ts` extensions on relative imports, but the source
// packages are written for tsc/bundler resolution and use extensionless
// relative imports (`from './visibility'`). This script rewrites those to
// `./visibility.ts` during the copy. Bare specifiers (`@legible/*`, `zod`) are
// left untouched — the deno.json import map resolves them.
//
// Usage:
//   node scripts/vendor-shared.mjs           # regenerate _shared (write)
//   node scripts/vendor-shared.mjs --check   # exit 1 if _shared is stale

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PKGS = ['types', 'validators', 'analytics', 'providers', 'media'];
const SHARED_ROOT = join(REPO_ROOT, 'supabase', 'functions', '_shared');
const EXT_RE = /\.(ts|tsx|js|mjs|cjs|json)$/;

// Rewrite extensionless relative import/export specifiers to add `.ts`.
// Matches `from './x'` / `from "../x"` in import + export-from statements.
function addTsExtensions(source) {
  return source.replace(/(\bfrom\s*['"])(\.\.?\/[^'"]+)(['"])/g, (m, pre, spec, post) =>
    EXT_RE.test(spec) ? m : `${pre}${spec}.ts${post}`,
  );
}

// All non-test .ts files under a package's src/, relative to that src dir.
function sourceFiles(srcDir) {
  const out = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      if (entry === '__tests__') continue;
      const abs = join(dir, entry);
      if (statSync(abs).isDirectory()) walk(abs);
      else if (entry.endsWith('.ts')) out.push(relative(srcDir, abs));
    }
  };
  walk(srcDir);
  return out.sort();
}

// Build the expected vendored content: { "<pkg>/<relpath>": transformedSource }.
function buildExpected() {
  const expected = new Map();
  for (const pkg of PKGS) {
    const srcDir = join(REPO_ROOT, 'packages', pkg, 'src');
    if (!existsSync(srcDir)) throw new Error(`Missing source dir: ${srcDir}`);
    for (const rel of sourceFiles(srcDir)) {
      const content = addTsExtensions(readFileSync(join(srcDir, rel), 'utf8'));
      expected.set(join(pkg, rel), content);
    }
  }
  return expected;
}

// All .ts files currently under _shared, as "<pkg>/<relpath>" keys.
function actualFiles() {
  const out = new Set();
  if (!existsSync(SHARED_ROOT)) return out;
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const abs = join(dir, entry);
      if (statSync(abs).isDirectory()) walk(abs);
      else if (entry.endsWith('.ts')) out.add(relative(SHARED_ROOT, abs));
    }
  };
  walk(SHARED_ROOT);
  return out;
}

const check = process.argv.includes('--check');
const expected = buildExpected();

if (check) {
  const drift = [];
  const actual = actualFiles();
  for (const [key, content] of expected) {
    const abs = join(SHARED_ROOT, key);
    if (!existsSync(abs)) drift.push(`missing:   _shared/${key}`);
    else if (readFileSync(abs, 'utf8') !== content) drift.push(`changed:   _shared/${key}`);
  }
  for (const key of actual) {
    if (!expected.has(key)) drift.push(`stale:     _shared/${key}`);
  }
  if (drift.length > 0) {
    console.error('vendor-shared --check: _shared is out of sync with packages/*/src:');
    for (const line of drift.sort()) console.error('  ' + line);
    console.error('\nRun `pnpm --filter supabase run vendor:shared` to regenerate.');
    process.exit(1);
  }
  console.log(
    `vendor-shared --check: OK (${expected.size} files in sync across ${PKGS.length} packages).`,
  );
} else {
  for (const pkg of PKGS) rmSync(join(SHARED_ROOT, pkg), { recursive: true, force: true });
  for (const [key, content] of expected) {
    const abs = join(SHARED_ROOT, key);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
  }
  console.log(
    `vendor-shared: wrote ${expected.size} files to supabase/functions/_shared across ${PKGS.length} packages.`,
  );
}

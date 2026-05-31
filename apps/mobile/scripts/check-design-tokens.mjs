import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const targets = ['app', 'src'].map((p) => join(root, p));
const extensions = new Set(['.ts', '.tsx', '.js', '.jsx']);
const bannedGlyphs = /[♥♡★☆🏅🏆🔔📋✓○↑↓✕＋]/u;
const hardcodedHex = /#[0-9A-Fa-f]{3,8}\b/u;
const ignored = ['src/__tests__/', 'src/ui/Icon.tsx'];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const rel = relative(root, path);
    if (ignored.some((prefix) => rel === prefix.replace(/\/$/, '') || rel.startsWith(prefix))) {
      continue;
    }
    const stat = statSync(path);
    if (stat.isDirectory()) {
      walk(path, out);
      continue;
    }
    const ext = path.slice(path.lastIndexOf('.'));
    if (extensions.has(ext)) out.push(path);
  }
  return out;
}

const failures = [];
for (const file of targets.flatMap((target) => walk(target))) {
  const rel = relative(root, file);
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, index) => {
    if (bannedGlyphs.test(line)) failures.push(`${rel}:${index + 1}: emoji/text glyph`);
    if (hardcodedHex.test(line)) failures.push(`${rel}:${index + 1}: hardcoded hex color`);
  });
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}

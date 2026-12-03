#!/usr/bin/env node
/**
 * sync-smart-gate.js
 *
 * Propagates the shared gate modules to each registered consumer repo: smart-gate-core
 * (scripts/smart-gate-core.js), the two-tier pass stamp (scripts/gate-stamp.mjs, built from
 * gate-stamp.ts; .mjs so it runs as ESM whatever the consumer's package type is) and the branch-name
 * check (scripts/branch-name.mjs, built from branch-name.ts, the same way).
 *
 * The canonical source is scripts/smart-gate-core.ts (real TypeScript, typechecked
 * by this repo's own `npm run typecheck` — no special setup). Consumers receive a
 * compiled, plain-JS build instead of the raw .ts source: this script always
 * recompiles first (`tsc -p scripts/tsconfig.build.json`), then distributes
 * scripts/dist/smart-gate-core.js as <consumer>/scripts/smart-gate-core.js —
 * same filename, same extension, same runtime artifact consumers have always
 * received. No consumer needs a newer Node version, a scripts/tsconfig.json, or
 * any change to its own quality-gate.js import to pick this up.
 *
 * Usage:
 *   node scripts/sync-smart-gate.js [--check] <path-to-consumer-repo> [<path> ...]
 *
 * --only-gate-stamp syncs just the stamp module. A consumer can put it in its own folder with
 * package.json "gateStamp.dir" (default "scripts").
 *
 * --check changes nothing and exits 1 when a consumer's copy differs from the freshly built
 * source (drift detection, usable from a consumer's own gate or a scheduled run).
 *
 * Example (run from oss-quality-standards root):
 *   node scripts/sync-smart-gate.js ../giselle-mui ../giselle-sections-sdk
 *
 * If the target file is already identical to the freshly-built source, it is
 * skipped with "up to date".
 *
 * Rule: run this before any PR that changes smart-gate behavior in a consumer repo.
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'fs';
import { execFileSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

/** Built file -> file name in the consumer's scripts/ folder. */
const ARTIFACTS = [
  { built: 'smart-gate-core.js', dest: 'smart-gate-core.js' },
  { built: 'gate-stamp.js', dest: 'gate-stamp.mjs' },
  { built: 'branch-name.js', dest: 'branch-name.mjs' },
];
const CHECK_ONLY = process.argv.includes('--check');
// --only-gate-stamp leaves smart-gate-core alone (for repos that keep it somewhere else).
const ONLY_STAMP = process.argv.includes('--only-gate-stamp');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));

if (args.length === 0) {
  console.error('Usage: node scripts/sync-smart-gate.js <consumer-repo-path> [...more]');
  console.error('');
  console.error('Example:');
  console.error('  node scripts/sync-smart-gate.js ../giselle-mui ../giselle-sections-sdk');
  process.exit(1);
}

// Always rebuild from the TypeScript source before distributing — never trust
// a possibly-stale scripts/dist/ left over from an earlier run.
console.log('Building smart-gate-core.ts…');
execFileSync('npx', ['tsc', '-p', 'scripts/tsconfig.build.json'], {
  cwd: repoRoot,
  stdio: 'inherit',
});

for (const { built } of ARTIFACTS) {
  if (!existsSync(path.resolve(__dirname, 'dist', built))) {
    console.error(`Source not found: ${built}`);
    process.exit(1);
  }
}
let allOk = true;
let failedCount = 0;

console.log('');
console.log(
  CHECK_ONLY ? 'Checking consumer repos for drift…' : 'Syncing gate modules to consumer repos…',
);

for (const target of args) {
  const absTarget = path.resolve(process.cwd(), target);
  const targetScripts = path.join(absTarget, 'scripts');
  const targetFile = path.join(targetScripts, 'smart-gate-core.js');

  if (!existsSync(absTarget)) {
    console.error(`  ✗  ${target} — repo not found at ${absTarget}`);
    allOk = false;
    failedCount++;
    continue;
  }

  if (!CHECK_ONLY && !existsSync(targetScripts)) mkdirSync(targetScripts, { recursive: true });

  // A consumer may keep the stamp module in its own folder: package.json "gateStamp.dir".
  let stampDir = 'scripts';
  try {
    const pkg = JSON.parse(readFileSync(path.join(absTarget, 'package.json'), 'utf8'));
    if (typeof pkg.gateStamp?.dir === 'string') stampDir = pkg.gateStamp.dir;
  } catch {
    // no package.json: default folder
  }

  for (const { built, dest } of ARTIFACTS) {
    if (ONLY_STAMP && dest !== 'gate-stamp.mjs') continue;
    const targetFile =
      dest === 'gate-stamp.mjs'
        ? path.join(absTarget, stampDir, dest)
        : path.join(targetScripts, dest);
    if (!CHECK_ONLY) mkdirSync(path.dirname(targetFile), { recursive: true });
    const sourceContent = readFileSync(path.resolve(__dirname, 'dist', built), 'utf8');
    const same = existsSync(targetFile) && readFileSync(targetFile, 'utf8') === sourceContent;
    if (same) {
      console.log(`  ✓  ${target}/${dest} — already up to date`);
      continue;
    }
    if (CHECK_ONLY) {
      console.error(`  ✗  ${target}/${dest} — differs from the canonical build`);
      allOk = false;
      failedCount++;
      continue;
    }
    try {
      copyFileSync(path.resolve(__dirname, 'dist', built), targetFile);
      console.log(`  ✓  ${target}/${dest} — synced`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`  ✗  ${target}/${dest} — copy failed: ${message}`);
      allOk = false;
      failedCount++;
    }
  }
}

console.log('');
if (allOk) {
  console.log('✅  Sync complete');
  process.exit(0);
} else {
  console.error(`❌  ${failedCount} of ${args.length} target(s) failed — check the lines above`);
  process.exit(1);
}

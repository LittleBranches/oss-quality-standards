#!/usr/bin/env node
/**
 * smart-gate-core
 *
 * Shared smart-gate core module for LittleBranches quality gates.
 * Canonical source (real TypeScript): LittleBranches/oss-quality-standards/scripts/smart-gate-core.ts
 *
 * If you're reading this as `smart-gate-core.js` in a consumer repo:
 * this is a compiled build, not the source. Do not edit this copy
 * directly; it will be silently overwritten by the next sync. Edit
 * smart-gate-core.ts in oss-quality-standards instead, then run from
 * there:
 *
 *   node scripts/sync-smart-gate.js ../giselle-mui ../giselle-sections-sdk
 *
 * Exports:
 *   FULL_FILE_THRESHOLD         — max changed files before targeted tests fall back to full suite
 *   DEFAULT_BUILD_TRIGGER       — RegExp[] triggering the tsup build step
 *   DEFAULT_STORY_TRIGGER       — RegExp[] triggering the Storybook build step
 *   DEFAULT_TEST_SKIP_ONLY      — RegExp[] where changes carry no bearing on tests
 *   resolveChangedFiles(dir)    — resolve diff since last pushed commit
 *   evaluateTriggers(files, opts) — determine which heavy steps should run
 *   resolveTargetedTests(files, dir) — map changed files to co-located .test.ts files
 *   loadYalcLinkedPackages(dirs) — package names currently linked via yalc.lock
 *   isLikelyYalcFailure(output, pkgs) — does failed-check output implicate a yalc-linked package?
 */

import { execSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import path from 'path';

// ── Constants ─────────────────────────────────────────────────────────────

/** Maximum changed files that bear on tests (not matching the skip-only list) before targeted tests fall back to the full suite. */
export const FULL_FILE_THRESHOLD = 25;

/** File patterns that trigger the tsup build step. */
export const DEFAULT_BUILD_TRIGGER: RegExp[] = [
  /^src\//,
  /^tsup\.config\.ts$/,
  /^tsconfig\.json$/,
  /^package\.json$/,
];

/** File patterns that trigger the Storybook build step. */
export const DEFAULT_STORY_TRIGGER: RegExp[] = [/\.stories\.(ts|tsx)$/, /^\.storybook\//, /^src\//];

/**
 * File patterns where changes carry no bearing on tests.
 * If ALL changed files match only these patterns, the test step is skipped.
 */
export const DEFAULT_TEST_SKIP_ONLY: RegExp[] = [
  /^\.storybook\//,
  /^\.github\//,
  /^docs\//,
  /^README/,
  /\.md$/,
  /\.mdx$/,
  /^scripts\//,
  /^\.githooks\//,
];

// ── Diff resolution ────────────────────────────────────────────────────────

export interface ChangedFilesResult {
  files: string[] | null;
  basis: 'merge-resolution' | 'upstream' | 'nearest-remote' | 'merge-base' | 'fallback';
  /** With basis `nearest-remote`: the remote branch whose history the push is compared against (for example `origin/main`). */
  baseRef?: string;
}

const gitOutput = (command: string, cwd: string): string =>
  execSync(command, { cwd, stdio: ['ignore', 'pipe', 'ignore'] })
    .toString()
    .trim();

const toLines = (output: string): string[] => (output ? output.split('\n').filter(Boolean) : []);

/**
 * The nearest point of the history that a remote branch already has: of every remote branch, the one whose shared history
 * with HEAD leaves the fewest commits that exist only here. A branch cut from main gives main's tip; a branch stacked on
 * another pushed branch gives that branch's tip, so the files of the branch underneath are not counted again.
 *
 * A remote branch that already holds HEAD itself is skipped: it would leave nothing to compare and report no changed
 * files, so the gate would run no tests at all.
 */
function nearestRemoteBase(appDir: string): { base: string; ref: string } | null {
  let head: string;
  let refs: string[];
  try {
    head = gitOutput('git rev-parse HEAD', appDir);
    refs = toLines(gitOutput('git for-each-ref --format="%(refname)" refs/remotes', appDir)).filter(
      (ref) => !ref.endsWith('/HEAD'),
    );
  } catch {
    return null;
  }
  let best: { base: string; ref: string; ahead: number } | null = null;
  for (const ref of refs) {
    try {
      const base = gitOutput(`git merge-base HEAD "${ref}"`, appDir);
      if (!base || base === head) continue;
      const ahead = Number(gitOutput(`git rev-list --count "${base}..HEAD"`, appDir));
      if (!best || ahead < best.ahead) best = { base, ref, ahead };
    } catch {
      // No shared history with this branch — skip it.
    }
  }
  return best ? { base: best.base, ref: best.ref.replace(/^refs\/remotes\//, '') } : null;
}

/**
 * The files a push has to re-check when all it adds is a merge of the default branch into an already pushed branch (a conflict
 * resolution, or bringing the branch up to date). Both sides passed a gate on their own, so only what can differ between them is
 * counted: files both sides changed since they parted (whichever side the resolution kept), and files the merge commit itself
 * left different from both. `null` when the push is anything else. It can miss two changes in different files that break each
 * other's behaviour; the type check still runs, and the next full gate catches the rest.
 */
function mergeResolutionFiles(appDir: string): string[] | null {
  try {
    const [, ours, theirs, ...more] = gitOutput('git rev-list --parents -n 1 HEAD', appDir).split(
      ' ',
    );
    if (!ours || !theirs || more.length > 0) return null;
    // only the merge itself is unpushed
    if (gitOutput('git rev-parse --verify "@{u}"', appDir) !== ours) return null;
    const fromDefault = ['origin/HEAD', 'origin/main', 'origin/master'].some((ref) => {
      try {
        gitOutput(`git merge-base --is-ancestor ${theirs} ${ref}`, appDir);
        return true;
      } catch {
        return false;
      }
    });
    if (!fromDefault) return null;
    const base = gitOutput(`git merge-base ${ours} ${theirs}`, appDir);
    const changed = (side: string) =>
      toLines(gitOutput(`git diff --name-only ${base} ${side}`, appDir));
    const inTheirs = new Set(changed(theirs));
    const editedInMerge = toLines(
      gitOutput('git diff-tree -r --cc --no-commit-id --name-only HEAD', appDir),
    );
    return [
      ...new Set([...changed(ours).filter((file) => inTheirs.has(file)), ...editedInMerge]),
    ].sort();
  } catch {
    return null;
  }
}

/**
 * Resolve the list of files changed since the last pushed commit.
 *
 * A merge of the default branch into a pushed branch is answered first (see `mergeResolutionFiles`): `merge-resolution`.
 * Otherwise it tries four strategies in order:
 *   1. Diff against upstream tracking branch — most precise for pre-push.
 *   2. Diff against the nearest commit a remote branch already has — a branch with no upstream yet (its first push) counts
 *      only its own files, also when it is stacked on another branch that is not in main yet.
 *   3. Diff against merge-base with a local main/master — when there is no remote branch to compare with.
 *   4. Fallback — returns null; caller must run the full gate.
 *
 * @param appDir  Absolute path to the repo root.
 */
export function resolveChangedFiles(appDir: string): ChangedFilesResult {
  const resolution = mergeResolutionFiles(appDir);
  if (resolution) return { files: resolution, basis: 'merge-resolution' };

  // 1. Upstream tracking branch.
  try {
    const upstream = execSync('git rev-parse --abbrev-ref --symbolic-full-name @{u}', {
      cwd: appDir,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
    const output = execSync(`git diff --name-only "${upstream}"...HEAD`, {
      cwd: appDir,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
    return { files: output ? output.split('\n').filter(Boolean) : [], basis: 'upstream' };
  } catch {
    // No upstream configured — fall through.
  }

  // 2. Nearest commit that a remote branch already has.
  const nearest = nearestRemoteBase(appDir);
  if (nearest) {
    try {
      const output = gitOutput(`git diff --name-only ${nearest.base} HEAD`, appDir);
      return { files: toLines(output), basis: 'nearest-remote', baseRef: nearest.ref };
    } catch {
      // Could not diff — fall through to the default branch.
    }
  }

  // 3. Merge-base against default branch.
  for (const branch of ['main', 'master']) {
    try {
      const base = execSync(`git merge-base HEAD ${branch}`, {
        cwd: appDir,
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .toString()
        .trim();
      const output = execSync(`git diff --name-only ${base} HEAD`, {
        cwd: appDir,
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .toString()
        .trim();
      return { files: output ? output.split('\n').filter(Boolean) : [], basis: 'merge-base' };
    } catch {
      // Branch not found — try next.
    }
  }

  // 4. Fallback — ambiguous diff; caller must run the full gate.
  return { files: null, basis: 'fallback' };
}

// ── Trigger evaluation ─────────────────────────────────────────────────────

export interface EvaluateTriggersOptions {
  buildTrigger?: RegExp[];
  storyTrigger?: RegExp[];
  testSkipOnly?: RegExp[];
  threshold?: number;
  includeStorybook?: boolean;
}

export interface TriggerResult {
  tests: 'all' | 'targeted' | 'none';
  build: boolean;
  storybook: boolean;
}

/**
 * Evaluate which heavy gate steps should run given the changed file list.
 *
 * @param files  Changed files from resolveChangedFiles, or null on failure.
 */
export function evaluateTriggers(
  files: string[] | null,
  opts: EvaluateTriggersOptions = {},
): TriggerResult {
  const {
    buildTrigger = DEFAULT_BUILD_TRIGGER,
    storyTrigger = DEFAULT_STORY_TRIGGER,
    testSkipOnly = DEFAULT_TEST_SKIP_ONLY,
    threshold = FULL_FILE_THRESHOLD,
    includeStorybook = false,
  } = opts;

  if (!files) return { tests: 'all', build: true, storybook: includeStorybook };
  if (files.length === 0) return { tests: 'none', build: false, storybook: false };

  // Markdown is never bundled, also when it sits beside the source (a component's README or roadmap).
  const built = files.filter((f) => !f.endsWith('.md'));
  const anyBuild = built.some((f) => buildTrigger.some((p) => p.test(f)));
  const anyStory = built.some((f) => storyTrigger.some((p) => p.test(f)));
  const onlyNonTest = files.every((f) => testSkipOnly.some((p) => p.test(f)));
  const anySrc = files.some((f) => f.startsWith('src/'));
  // Only files that can bear on tests count towards the threshold: a branch that adds a component also adds its
  // README, roadmap, changeset and docs, and those must not push it over into the full suite.
  const testRelevantCount = files.filter((f) => !testSkipOnly.some((p) => p.test(f))).length;

  let tests: 'all' | 'targeted' | 'none';
  if (onlyNonTest) {
    tests = 'none';
  } else if (testRelevantCount > threshold) {
    tests = 'all';
  } else if (!anySrc) {
    // No src/ files changed — resolveTargetedTests would return [].
    // Fall back to the full suite to avoid running zero tests.
    tests = 'all';
  } else {
    tests = 'targeted';
  }

  return { tests, build: anyBuild, storybook: includeStorybook && anyStory };
}

// ── Targeted test resolution ──────────────────────────────────────────────

/**
 * Given the list of changed files, return the co-located .test.ts files to run.
 * Returns an empty array when no co-located tests are found
 * (caller must treat this as a signal to run the full suite).
 *
 * Resolution rules:
 *   - foo.tsx / foo.ts / foo.js → foo.test.ts
 *   - foo.styles.ts → foo.styles.test.ts + foo.test.ts
 *   - foo.utils.ts  → foo.utils.test.ts  + foo.test.ts
 *   - foo.test.ts   → itself (if it exists on disk)
 *
 * @param changedFiles  Changed files relative to appDir.
 * @param appDir        Absolute path to the repo root.
 */
export function resolveTargetedTests(changedFiles: string[], appDir: string): string[] {
  const testFiles = new Set<string>();

  for (const f of changedFiles) {
    if (!f.startsWith('src/')) continue;

    const dir = path.dirname(f);
    const base = path.basename(f);
    const stem = base.replace(/\.(tsx?|js)$/, '');

    // The file is itself a test file.
    if (base.endsWith('.test.ts')) {
      if (existsSync(path.resolve(appDir, f))) testFiles.add(f);
      continue;
    }

    // foo.tsx / foo.ts → foo.test.ts
    const direct = path.join(dir, `${stem}.test.ts`);
    if (existsSync(path.resolve(appDir, direct))) testFiles.add(direct);

    // foo.styles.ts → foo.styles.test.ts + foo.test.ts
    if (stem.endsWith('.styles')) {
      const stylesTest = path.join(dir, `${stem}.test.ts`);
      if (existsSync(path.resolve(appDir, stylesTest))) testFiles.add(stylesTest);
      const componentStem = stem.replace(/\.styles$/, '');
      const componentTest = path.join(dir, `${componentStem}.test.ts`);
      if (existsSync(path.resolve(appDir, componentTest))) testFiles.add(componentTest);
    }

    // foo.utils.ts → foo.test.ts (util changes can affect the parent component's tests too)
    if (stem.endsWith('.utils')) {
      const componentStem = stem.replace(/\.utils$/, '');
      const componentTest = path.join(dir, `${componentStem}.test.ts`);
      if (existsSync(path.resolve(appDir, componentTest))) testFiles.add(componentTest);
    }
  }

  return [...testFiles];
}

// ── Yalc dependency-resolution failure detection ──────────────────────────

interface YalcLockFile {
  packages?: Record<string, unknown>;
}

/**
 * Read yalc.lock (if present) in each given directory and return the set of
 * package names currently linked via yalc across all of them.
 *
 * @param dirs  Absolute directories to check for a yalc.lock file.
 */
export function loadYalcLinkedPackages(dirs: string[]): string[] {
  const names = new Set<string>();
  for (const dir of dirs) {
    const lockPath = path.join(dir, 'yalc.lock');
    if (!existsSync(lockPath)) continue;
    try {
      const data: YalcLockFile = JSON.parse(readFileSync(lockPath, 'utf8'));
      for (const name of Object.keys(data.packages ?? {})) {
        names.add(name);
      }
    } catch {
      // Malformed or unreadable lockfile — never let this block a check.
    }
  }
  return [...names];
}

/**
 * Whether a failed check's captured output looks like it involves a
 * yalc-linked package rather than a real regression in this repo's own
 * code. Deliberately keys on the linked package's name actually appearing
 * in the output — a path-based signal — rather than matching any bundler
 * or tool's exact error wording ("Could not resolve", "Module not found",
 * "Cannot find module", etc.), which varies across tools and versions.
 *
 * @param output              Captured stdout+stderr from the failed step.
 * @param yalcLinkedPackages  Package names from loadYalcLinkedPackages.
 */
export function isLikelyYalcFailure(output: string, yalcLinkedPackages: string[]): boolean {
  if (!output || yalcLinkedPackages.length === 0) return false;
  return yalcLinkedPackages.some((pkg) => output.includes(pkg));
}

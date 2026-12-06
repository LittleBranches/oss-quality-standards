/**
 * gate-stamp
 *
 * Shared two-tier pass stamp for LittleBranches quality gates.
 * Canonical source (real TypeScript): this file, in LittleBranches/oss-quality-standards.
 * Consumers receive a compiled copy as scripts/gate-stamp.mjs. Do not edit that copy: the next
 * sync overwrites it. Edit this file, then run `node scripts/sync-smart-gate.js <repo>`.
 *
 * A stamp records that the gate went green on one exact, committed tree, so identical content is
 * never verified twice. Two kinds, two tiers:
 *   - 'smart': the fast pre-push gate passed. Lets a re-push of the same content skip the hook.
 *   - 'full':  the whole gate passed (every test, every build). Written only by a full run;
 *              /create-pr style flows require it once per PR. A full pass also records 'smart'.
 * The kind is part of the key, so a smart stamp can never satisfy a full check.
 *
 * Key = tree hash (content only: amend, rename and rebase-with-same-tree all match)
 *     + gate hash (the files named by "gateStamp.gateFiles", directories walked)
 *     + node major + hash of package-lock.json.
 * Stamps are files in the git common dir (.git/quality-gate-stamps/): local, untracked, shared by
 * every worktree.
 *
 * Per-repo contract: the repo keeps its own checks and adds to package.json
 *   "gateStamp": { "gateFiles": ["scripts", "package.json", ".githooks/pre-push"],
 *                  "fullCommand": "npm run check:verify:full" }
 * and exposes the scripts gate:fast, gate:full, gate:full:status (see docs/quality-gate.md).
 *
 * CLI (run from anywhere inside the repo):
 *   gate-stamp.mjs check <sha>...   exit 0 when every sha has a smart stamp (pre-push hook)
 *   gate-stamp.mjs write [--full]   record a pass for HEAD; refuses a dirty tree
 *   gate-stamp.mjs status [rev]     one line; exit 0 when rev (default HEAD) has a full stamp
 *   gate-stamp.mjs ensure [rev]     status; when missing, run gateStamp.fullCommand, then report. Refused on a branch with
 *                                   an open pull request (the pre-push hook gates it) unless --again is passed
 *   gate-stamp.mjs version          print GATE_STAMP_VERSION
 */
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Version of this module. A consumer's copy is compared with the canonical one by the sync script. */
export const GATE_STAMP_VERSION = 2;

/** Bump to invalidate every existing stamp by hand. */
export const GATE_VERSION = 1;

export type StampKind = 'smart' | 'full';

export interface GateStampConfig {
  /** Files and directories (repo-relative) whose content defines what the gate checks. */
  gateFiles: string[];
  /** Command that runs the repo's full gate and, on success, records the full stamp. */
  fullCommand: string;
}

const STAMP_DIR = 'quality-gate-stamps';
const ZERO_SHA = /^0+$/;

function gitEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith('GIT_')) delete env[key];
  return env;
}

function git(appDir: string, args: string[]): string {
  return execFileSync('git', args, {
    cwd: appDir,
    stdio: ['ignore', 'pipe', 'ignore'],
    env: gitEnv(),
  })
    .toString()
    .trim();
}

function walk(target: string, out: string[] = []): string[] {
  if (!existsSync(target)) return out;
  if (!statSync(target).isDirectory()) {
    out.push(target);
    return out;
  }
  for (const name of readdirSync(target).sort()) {
    if (name === 'node_modules') continue;
    walk(path.join(target, name), out);
  }
  return out;
}

/** The repo root and the config from its package.json "gateStamp" key. */
export function loadConfig(appDir: string): GateStampConfig {
  const pkg = JSON.parse(readFileSync(path.join(appDir, 'package.json'), 'utf8')) as {
    gateStamp?: Partial<GateStampConfig>;
  };
  const cfg = pkg.gateStamp;
  if (!cfg || !Array.isArray(cfg.gateFiles) || typeof cfg.fullCommand !== 'string') {
    throw new Error('package.json needs "gateStamp": { "gateFiles": [...], "fullCommand": "..." }');
  }
  return { gateFiles: cfg.gateFiles, fullCommand: cfg.fullCommand };
}

/** Hash of the gate itself: the configured files and directories. */
export function hashGate(appDir: string, cfg: GateStampConfig): string {
  const hash = createHash('sha256');
  for (const entry of cfg.gateFiles) {
    for (const file of walk(path.join(appDir, entry))) {
      hash.update(path.relative(appDir, file));
      hash.update(readFileSync(file));
    }
  }
  return hash.digest('hex');
}

function hashLockfile(appDir: string): string {
  const lock = path.join(appDir, 'package-lock.json');
  return existsSync(lock) ? createHash('sha256').update(readFileSync(lock)).digest('hex') : 'none';
}

/** The tree hash a commit-ish holds, or null when it is not a commit in this repo. */
export function treeOf(appDir: string, rev: string): string | null {
  try {
    return git(appDir, ['rev-parse', '--verify', '--quiet', `${rev}^{tree}`]) || null;
  } catch {
    return null;
  }
}

export function stampKey(
  appDir: string,
  cfg: GateStampConfig,
  tree: string,
  kind: StampKind = 'smart',
): string {
  const parts = [
    // A smart key carries no kind line, so stamps from before kinds existed stay valid.
    ...(kind === 'full' ? ['kind=full'] : []),
    `tree=${tree}`,
    `gate=${GATE_VERSION}:${hashGate(appDir, cfg)}`,
    `node=${process.versions.node.split('.')[0]}`,
    `lock=${hashLockfile(appDir)}`,
  ];
  return createHash('sha256').update(parts.join('\n')).digest('hex');
}

function stampDir(appDir: string): string {
  const common = git(appDir, ['rev-parse', '--git-common-dir']);
  return path.join(path.resolve(appDir, common), STAMP_DIR);
}

export function hasStamp(
  appDir: string,
  cfg: GateStampConfig,
  tree: string,
  kind: StampKind = 'smart',
): boolean {
  return existsSync(path.join(stampDir(appDir), stampKey(appDir, cfg, tree, kind)));
}

/** True when nothing tracked is modified and nothing untracked (not ignored) sits in the tree. */
export function isWorkingTreeClean(appDir: string): boolean {
  try {
    return git(appDir, ['status', '--porcelain']) === '';
  } catch {
    return false;
  }
}

/** Record a pass for `rev`. Refuses a dirty tree: the gate checked files that are not in the commit. */
export function writeStamp(
  appDir: string,
  cfg: GateStampConfig,
  kind: StampKind = 'smart',
  rev = 'HEAD',
): 'written' | 'dirty' | 'error' {
  try {
    if (!isWorkingTreeClean(appDir)) return 'dirty';
    const tree = treeOf(appDir, rev);
    if (!tree) return 'error';
    const dir = stampDir(appDir);
    mkdirSync(dir, { recursive: true });
    const body = `${tree}\n${new Date().toISOString()}\n`;
    writeFileSync(path.join(dir, stampKey(appDir, cfg, tree, kind)), body);
    // A full pass covers everything the smart gate checks.
    if (kind === 'full') writeFileSync(path.join(dir, stampKey(appDir, cfg, tree, 'smart')), body);
    return 'written';
  } catch {
    return 'error';
  }
}

/** True when every pushed sha has a smart stamp. A zero sha (branch deletion) is ignored. */
export function allStamped(appDir: string, cfg: GateStampConfig, shas: string[]): boolean {
  for (const sha of shas) {
    if (ZERO_SHA.test(sha)) continue;
    const tree = treeOf(appDir, sha);
    if (!tree || !hasStamp(appDir, cfg, tree)) return false;
  }
  return true;
}

/** One line saying whether `rev` holds a full stamp; ok is false when it does not. */
export function fullStatus(
  appDir: string,
  cfg: GateStampConfig,
  rev = 'HEAD',
): { ok: boolean; line: string } {
  const tree = treeOf(appDir, rev);
  if (!tree) return { ok: false, line: `full gate: unknown revision ${rev}` };
  const short = tree.slice(0, 10);
  if (hasStamp(appDir, cfg, tree, 'full'))
    return { ok: true, line: `full gate: PASSED for tree ${short}` };
  const dirty = rev === 'HEAD' && !isWorkingTreeClean(appDir);
  return {
    ok: false,
    line: `full gate: MISSING for tree ${short}${dirty ? ' (working tree is dirty, commit first)' : ''} — run: npm run gate:full`,
  };
}

/**
 * Whether the checked-out branch has an open pull request, asked of the `gh` CLI. No `gh`, no sign-in, no network or no pull
 * request all answer false: the refusal is a guard against wasted runs, never a reason a gate cannot run.
 */
export function hasOpenPullRequest(appDir: string): boolean {
  const result = spawnSync('gh', ['pr', 'view', '--json', 'state', '--jq', '.state'], {
    cwd: appDir,
    encoding: 'utf8',
    env: gitEnv(),
    timeout: 20_000,
  });
  return result.status === 0 && result.stdout.trim() === 'OPEN';
}

function main(argv: string[]): number {
  const [cmd, ...rest] = argv;
  if (cmd === 'version') {
    console.log(GATE_STAMP_VERSION);
    return 0;
  }
  const appDir = git(process.cwd(), ['rev-parse', '--show-toplevel']);
  const cfg = loadConfig(appDir);
  if (cmd === 'check') return rest.length > 0 && allStamped(appDir, cfg, rest) ? 0 : 1;
  if (cmd === 'write') {
    const result = writeStamp(appDir, cfg, rest.includes('--full') ? 'full' : 'smart');
    if (result === 'written') console.log(' 🔖  Pass stamp recorded');
    else if (result === 'dirty')
      console.log(' ℹ️   No pass stamp: uncommitted changes (commit, then run the gate once)');
    return 0;
  }
  if (cmd === 'status' || cmd === 'ensure') {
    const rev = rest.find((arg) => !arg.startsWith('--'));
    let result = fullStatus(appDir, cfg, rev);
    if (cmd === 'ensure' && !result.ok) {
      if (!isWorkingTreeClean(appDir)) {
        console.log(result.line);
        return 1;
      }
      if (!rest.includes('--again') && hasOpenPullRequest(appDir)) {
        console.log(
          `${result.line}\nnot run: a pull request is already open for this branch. Just push: the pre-push hook gates it.\n` +
            'The full gate runs once, before a pull request opens. Only if the owner asks: npm run gate:full -- --again',
        );
        return 1;
      }
      console.log(`${result.line}\nrunning the full gate (several minutes)…`);
      spawnSync(cfg.fullCommand, { cwd: appDir, stdio: 'inherit', shell: true });
      result = fullStatus(appDir, cfg, rev);
    }
    console.log(result.line);
    return result.ok ? 0 : 1;
  }
  console.error(
    'usage: gate-stamp.mjs check <sha>... | write [--full] | status [rev] | ensure [rev] [--again] | version',
  );
  return 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}

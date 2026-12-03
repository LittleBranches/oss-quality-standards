/**
 * branch-name.ts
 *
 * The shared branch-name check: every branch carries the number of the ticket it belongs to, so
 * stale work and work in progress can be told apart from the name alone.
 *
 *   <type>/<YYYYMMDD>-<issue>-<slug>
 *
 * `<issue>` is the ticket number, prefixed with the tracker's name when the ticket is not in the
 * repo's own tracker (`other-1168`). Example: `fix/20261202-840-drop-legacy-entries`.
 *
 * Consumers get a compiled copy (scripts/branch-name.mjs) from scripts/sync-smart-gate.js. It is
 * both a module (`checkBranchName`) and a small CLI that the git hooks call:
 *
 *   node scripts/branch-name.mjs check <branch> [...]   exit 1 and explain when a name does not conform
 *   node scripts/branch-name.mjs warn <branch>          explain, but always exit 0 (post-checkout)
 *
 * Names a repo exempts live in its package.json: { "branchNames": { "exempt": ["chore/session-wrap-*"] } }.
 * `main` is always exempt. A pattern is an exact name, or a name ending in `*` that matches any
 * branch starting with the text before it.
 */
import { readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** The branch prefixes of the standards' section 2.1. */
export const PREFIXES = [
  'feature',
  'fix',
  'chore',
  'docs',
  'data',
  'refactor',
  'test',
  'style',
] as const;

/** Branches no repo needs to exempt by hand. */
export const ALWAYS_EXEMPT: readonly string[] = ['main'];

const FORMAT = '<type>/<YYYYMMDD>-<issue>-<slug>';
const EXAMPLE = 'fix/20261202-840-drop-legacy-entries';

const DATE = /^(\d{8})-/;
const ISSUE = /^((?:[a-z][a-z0-9]*-)?\d{1,6})-/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type BranchCheck = { ok: true } | { ok: false; reason: string; hint: string };

/** True when `name` is one of the exempt patterns (an exact name, or a prefix ending in `*`). */
export function isExempt(name: string, patterns: readonly string[]): boolean {
  return [...ALWAYS_EXEMPT, ...patterns].some((pattern) =>
    pattern.endsWith('*') ? name.startsWith(pattern.slice(0, -1)) : name === pattern,
  );
}

/** Whether a branch name carries the date and the issue number, and if not, what is missing. */
export function checkBranchName(name: string, exempt: readonly string[] = []): BranchCheck {
  if (isExempt(name, exempt)) return { ok: true };

  const slash = name.indexOf('/');
  const type = slash === -1 ? '' : name.slice(0, slash);
  const rest = slash === -1 ? name : name.slice(slash + 1);
  const generic = `Rename it to ${FORMAT}, for example ${EXAMPLE}: git branch -m ${name} <new-name>`;

  if (!(PREFIXES as readonly string[]).includes(type)) {
    return {
      ok: false,
      reason: `"${name}" does not start with an allowed prefix (${PREFIXES.join(', ')}) and a slash.`,
      hint: generic,
    };
  }

  const date = DATE.exec(rest);
  if (!date) {
    return {
      ok: false,
      reason: `"${name}" has no date after the prefix (${type}/YYYYMMDD-…).`,
      hint: generic,
    };
  }

  const afterDate = rest.slice(date[0].length);
  const issue = ISSUE.exec(afterDate);
  if (!issue) {
    return {
      ok: false,
      reason: `"${name}" has no issue number after the date, so nothing ties it to a ticket.`,
      hint: `Add the ticket number: git branch -m ${name} ${type}/${date[1]}-<issue>-${afterDate}`,
    };
  }

  const slug = afterDate.slice(issue[0].length);
  if (!SLUG.test(slug)) {
    return {
      ok: false,
      reason: `"${name}" needs a short lowercase slug after the issue number (letters, digits, hyphens).`,
      hint: generic,
    };
  }

  return { ok: true };
}

/** The repo's own exemptions from its package.json; none when the file or the key is missing. */
export function loadExempt(cwd: string = process.cwd()): string[] {
  try {
    const pkg = JSON.parse(readFileSync(path.join(cwd, 'package.json'), 'utf8')) as {
      branchNames?: { exempt?: unknown };
    };
    const list = pkg.branchNames?.exempt;
    return Array.isArray(list)
      ? list.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

/** The CLI: returns the exit code and writes its explanation to `write`. */
export function run(
  argv: readonly string[],
  write: (line: string) => void = console.error,
): number {
  const [mode, ...names] = argv;
  if ((mode !== 'check' && mode !== 'warn') || names.length === 0) {
    write('Usage: node scripts/branch-name.mjs <check|warn> <branch> [...]');
    return 2;
  }

  const exempt = loadExempt();
  let failed = false;
  for (const name of names) {
    const result = checkBranchName(name, exempt);
    if (result.ok) continue;
    failed = true;
    write(`${mode === 'check' ? 'pre-push: refusing' : 'warning:'} ${result.reason}`);
    write(`  ${result.hint}`);
  }
  if (failed && mode === 'check') {
    write(
      '  (Exempt branches: package.json "branchNames.exempt". Bypass in an emergency: git push --no-verify.)',
    );
  }
  return failed && mode === 'check' ? 1 : 0;
}

// Run as a CLI only when this file is the one node was started with. Compare real paths: the module's
// own URL is resolved, so a path through a symlink (macOS temp folders, linked checkouts) would not match.
const startedWith = process.argv[1] ? pathToFileURL(realpathSync(process.argv[1])).href : '';
if (import.meta.url === startedWith) {
  process.exit(run(process.argv.slice(2)));
}

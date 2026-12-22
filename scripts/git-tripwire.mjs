#!/usr/bin/env node
/**
 * git-tripwire.mjs: runs a command (the tests) and fails if it changed the real repository.
 *
 * Git runs a hook with GIT_DIR and friends set to the real repository, so a test that runs `git init` or `git config`
 * in a throw-away folder can write to the real repository instead (it has turned a real checkout into a bare
 * repository). This records the checksum of the real `.git/config` and of `HEAD` before the command runs, and
 * exits 1 after it if either is different, even when the command itself passed.
 *
 * The `[branch "..."]` sections of the config are left out of the checksum: `git worktree add` and `git push -u`, run
 * by you or by another session meanwhile, add them to the shared config. Everything else (`core.bare`, the remotes,
 * extensions) is compared.
 *
 * Usage: node scripts/git-tripwire.mjs <command> [args...]
 */
import { spawnSync, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

export function checksum(file) {
  try {
    let text = readFileSync(file, 'utf-8');
    if (path.basename(file) === 'config')
      text = text.replace(/^\[branch "[^\n]*\]\n(?:[ \t]+[^\n]*\n?)*/gm, '');
    return createHash('sha1').update(text).digest('hex');
  } catch {
    return 'missing';
  }
}

/** The files to watch, or `null` when this is not a git checkout (an unpacked archive). */
export function watchedFiles() {
  const git = (...args) =>
    execFileSync('git', args, { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try {
    return [
      path.join(git('rev-parse', '--path-format=absolute', '--git-common-dir'), 'config'),
      path.join(git('rev-parse', '--absolute-git-dir'), 'HEAD'),
    ];
  } catch {
    return null;
  }
}

function main(argv) {
  if (argv.length === 0) {
    console.error('usage: node scripts/git-tripwire.mjs <command> [args...]');
    return 2;
  }
  const files = watchedFiles();
  const before = files ? files.map(checksum) : [];
  const result = spawnSync(argv[0], argv.slice(1), { stdio: 'inherit' });
  const status = result.status ?? 1;
  const changed = files ? files.filter((file, index) => checksum(file) !== before[index]) : [];
  if (changed.length > 0) {
    console.error(
      `\nA test changed the real repository: ${changed.join(', ')}.\nA test that runs git must remove the GIT_* variables from its environment.`,
    );
    return 1;
  }
  return status;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)
) {
  process.exit(main(process.argv.slice(2)));
}

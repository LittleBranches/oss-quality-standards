/**
 * Tests for resolveChangedFiles: which files a push counts as changed.
 *
 * Run with `npm run test:smart-gate` (it builds scripts/smart-gate-core.ts first). Each test builds a real
 * temporary git repo with a bare "remote", so the answers are git's own, not a mock's.
 *
 * The rule under test: with no upstream configured, the smart gate diffs against the NEAREST commit that is already on
 * a remote branch, so a branch stacked on another unpushed-to-main branch counts only its own files, and a stale local
 * `main` can never make the whole stack look changed.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { resolveChangedFiles } from './dist/smart-gate-core.js';

/**
 * Git runs hooks (the pre-push hook that runs this test) with GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE and friends set. Left in the
 * environment they send every git command here to the repo being pushed instead of the temporary one: `git init`, `config`,
 * `checkout` and `commit` would then change the real repo. So every GIT_* variable is removed, from this process too, because the
 * function under test starts git itself.
 */
export function withoutGitVariables(env) {
  return Object.fromEntries(Object.entries(env).filter(([name]) => !name.startsWith('GIT_')));
}
for (const name of Object.keys(process.env)) if (name.startsWith('GIT_')) delete process.env[name];

const roots = [];
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })));

// the repos are also isolated from the machine's own git config (hooks, signing, identity), so the tests mean the same everywhere
const ISOLATED = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' };
const git = (cwd, ...args) =>
  execFileSync('git', args, { cwd, env: ISOLATED, stdio: ['ignore', 'pipe', 'pipe'] })
    .toString()
    .trim();

/** Commits the given files (name -> content) on the current branch. */
function commit(work, files, message = 'change') {
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(work, name)), { recursive: true });
    writeFileSync(path.join(work, name), content);
  }
  git(work, 'add', '-A');
  git(work, 'commit', '-q', '-m', message);
}

/** A working repo with a bare remote named origin and one commit on main, pushed. */
function makeRepo() {
  const root = mkdtempSync(path.join(tmpdir(), 'smart-gate-'));
  roots.push(root);
  const remote = path.join(root, 'remote.git');
  const work = path.join(root, 'work');
  mkdirSync(work);
  git(root, 'init', '-q', '--bare', '-b', 'main', remote);
  git(work, 'init', '-q', '-b', 'main');
  git(work, 'config', 'user.email', 'test@example.test');
  git(work, 'config', 'user.name', 'Test');
  git(work, 'remote', 'add', 'origin', remote);
  commit(work, { 'src/base.ts': 'base' }, 'base');
  git(work, 'push', '-q', '-u', 'origin', 'main');
  return work;
}

const sorted = (files) => [...files].sort();

describe('the test environment', () => {
  it('has none of the variables a git hook leaks, so git can only reach the repo it is run in', () => {
    const leaked = withoutGitVariables({
      GIT_DIR: '/real/.git',
      GIT_WORK_TREE: '/real',
      GIT_INDEX_FILE: '/real/.git/index',
      GIT_PREFIX: '',
      PATH: '/usr/bin',
      HOME: '/home/test',
    });
    assert.deepEqual(leaked, { PATH: '/usr/bin', HOME: '/home/test' });
    assert.deepEqual(
      Object.keys(process.env).filter((name) => name.startsWith('GIT_')),
      [],
    );
  });
});

describe('resolveChangedFiles, with no upstream', () => {
  it('counts only the files of a branch cut from main', () => {
    const work = makeRepo();
    git(work, 'checkout', '-q', '-b', 'feature/a');
    commit(work, { 'src/a1.ts': '1', 'src/a2.ts': '2' });
    const result = resolveChangedFiles(work);
    assert.deepEqual(sorted(result.files), ['src/a1.ts', 'src/a2.ts']);
    assert.equal(result.basis, 'nearest-remote');
  });

  it('counts only its own files when it is stacked on another pushed branch', () => {
    const work = makeRepo();
    git(work, 'checkout', '-q', '-b', 'feature/base');
    commit(work, { 'src/base1.ts': '1', 'src/base2.ts': '2', 'src/base3.ts': '3' });
    git(work, 'push', '-q', 'origin', 'feature/base');
    git(work, 'checkout', '-q', '-b', 'feature/stacked');
    commit(work, { 'src/own1.ts': '1', 'src/own2.ts': '2' });
    // local main is untouched and stale: diffing against it would count all five files
    const result = resolveChangedFiles(work);
    assert.deepEqual(sorted(result.files), ['src/own1.ts', 'src/own2.ts']);
    assert.equal(result.basis, 'nearest-remote');
    assert.equal(result.baseRef, 'origin/feature/base');
  });

  it('is not thrown off by a main that moved on after the branch was cut', () => {
    const work = makeRepo();
    git(work, 'checkout', '-q', '-b', 'feature/a');
    commit(work, { 'src/a.ts': 'a' });
    git(work, 'checkout', '-q', 'main');
    commit(work, { 'src/later-on-main.ts': 'x' });
    git(work, 'push', '-q', 'origin', 'main');
    git(work, 'checkout', '-q', 'feature/a');
    assert.deepEqual(resolveChangedFiles(work).files, ['src/a.ts']);
  });

  it('counts the commits since the last push when the branch was pushed before', () => {
    const work = makeRepo();
    git(work, 'checkout', '-q', '-b', 'feature/a');
    commit(work, { 'src/pushed.ts': 'p' });
    git(work, 'push', '-q', 'origin', 'feature/a');
    commit(work, { 'src/new.ts': 'n' });
    assert.deepEqual(resolveChangedFiles(work).files, ['src/new.ts']);
  });

  it('never takes a remote branch that already contains the commit as a base, so it cannot report nothing', () => {
    const work = makeRepo();
    git(work, 'checkout', '-q', '-b', 'feature/a');
    commit(work, { 'src/a.ts': 'a' });
    // another remote branch holds this very commit: using it as the base would diff to zero files
    git(work, 'push', '-q', 'origin', 'feature/a:refs/heads/someone-elses-copy');
    git(work, 'fetch', '-q', 'origin');
    const result = resolveChangedFiles(work);
    assert.deepEqual(result.files, ['src/a.ts']);
  });

  it('falls back to the merge-base with a local main when there is no remote at all', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'smart-gate-'));
    roots.push(root);
    git(root, 'init', '-q', '-b', 'main');
    git(root, 'config', 'user.email', 'test@example.test');
    git(root, 'config', 'user.name', 'Test');
    commit(root, { 'src/base.ts': 'base' });
    git(root, 'checkout', '-q', '-b', 'feature/a');
    commit(root, { 'src/a.ts': 'a' });
    const result = resolveChangedFiles(root);
    assert.deepEqual(result.files, ['src/a.ts']);
    assert.equal(result.basis, 'merge-base');
  });

  it('asks for the full gate when no base can be found', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'smart-gate-'));
    roots.push(root);
    git(root, 'init', '-q', '-b', 'trunk');
    git(root, 'config', 'user.email', 'test@example.test');
    git(root, 'config', 'user.name', 'Test');
    commit(root, { 'src/a.ts': 'a' });
    assert.deepEqual(resolveChangedFiles(root), { files: null, basis: 'fallback' });
  });
});

describe('resolveChangedFiles, with an upstream', () => {
  it('still diffs against the upstream first', () => {
    const work = makeRepo();
    git(work, 'checkout', '-q', '-b', 'feature/a');
    commit(work, { 'src/pushed.ts': 'p' });
    git(work, 'push', '-q', '-u', 'origin', 'feature/a');
    commit(work, { 'src/new.ts': 'n' });
    const result = resolveChangedFiles(work);
    assert.deepEqual(result.files, ['src/new.ts']);
    assert.equal(result.basis, 'upstream');
  });
});

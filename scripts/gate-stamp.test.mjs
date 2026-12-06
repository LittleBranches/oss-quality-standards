/**
 * Tests for the shared two-tier pass stamp. Run with `npm run test:smart-gate` (builds first).
 * Each test gets a throwaway git repo, so the answers are git's own, not a mock's.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { allStamped, fullStatus, hasStamp, treeOf, writeStamp } from './dist/gate-stamp.js';

// Hooks run with GIT_* set; left in place they would point every git call at the repo being pushed.
for (const name of Object.keys(process.env)) if (name.startsWith('GIT_')) delete process.env[name];

const cfg = { gateFiles: ['scripts/gate', 'package.json'], fullCommand: 'true' };
let dir;

const git = (...args) =>
  execFileSync('git', args, { cwd: dir, stdio: ['ignore', 'pipe', 'ignore'] })
    .toString()
    .trim();

function commit(file, content, message = 'change') {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  writeFileSync(path.join(dir, file), content);
  git('add', '-A');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', message);
}

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'gate-stamp-'));
  git('init', '-q', '-b', 'main');
  commit('scripts/gate/gate.js', 'gate v1');
  commit('package.json', '{"name":"x"}');
  commit('package-lock.json', '{"lock":1}');
  commit('src/a.ts', 'export const a = 1;');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const head = () => git('rev-parse', 'HEAD');
const tree = () => treeOf(dir, 'HEAD');

describe('smart stamp', () => {
  it('misses, then hits after a pass; survives amend and rename', () => {
    assert.equal(allStamped(dir, cfg, [head()]), false);
    assert.equal(writeStamp(dir, cfg), 'written');
    assert.equal(allStamped(dir, cfg, [head()]), true);
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--amend', '-m', 'reworded');
    assert.equal(allStamped(dir, cfg, [head()]), true);
  });

  it('is invalidated by source, lockfile and gate-file changes', () => {
    for (const [file, content] of [
      ['src/a.ts', 'export const a = 2;'],
      ['package-lock.json', '{"lock":2}'],
      ['scripts/gate/gate.js', 'gate v2'],
    ]) {
      writeStamp(dir, cfg);
      commit(file, content);
      assert.equal(allStamped(dir, cfg, [head()]), false, file);
    }
  });

  it('refuses a dirty or untracked tree, ignores deletions, needs every sha', () => {
    writeFileSync(path.join(dir, 'src/new.ts'), 'untracked');
    assert.equal(writeStamp(dir, cfg), 'dirty');
    rmSync(path.join(dir, 'src/new.ts'));
    const first = head();
    writeStamp(dir, cfg);
    commit('src/b.ts', 'export const b = 1;');
    assert.equal(allStamped(dir, cfg, [first, head()]), false);
    assert.equal(allStamped(dir, cfg, [first, '0'.repeat(40)]), true);
    assert.equal(allStamped(dir, cfg, ['1'.repeat(40)]), false);
  });
});

describe('full stamp', () => {
  it('a smart stamp never satisfies a full check', () => {
    writeStamp(dir, cfg, 'smart');
    assert.equal(hasStamp(dir, cfg, tree(), 'full'), false);
    assert.equal(fullStatus(dir, cfg).ok, false);
  });

  it('a full pass hits, also records the smart stamp, and names the tree', () => {
    assert.equal(writeStamp(dir, cfg, 'full'), 'written');
    assert.equal(hasStamp(dir, cfg, tree(), 'full'), true);
    assert.equal(allStamped(dir, cfg, [head()]), true);
    assert.ok(fullStatus(dir, cfg).line.includes(tree().slice(0, 10)));
  });

  it('is invalidated by any content, lockfile or gate-file change', () => {
    for (const [file, content] of [
      ['src/a.ts', 'export const a = 2;'],
      ['package-lock.json', '{"lock":2}'],
      ['scripts/gate/gate.js', 'gate v2'],
    ]) {
      writeStamp(dir, cfg, 'full');
      commit(file, content);
      assert.equal(fullStatus(dir, cfg).ok, false, file);
    }
  });

  it('is invalidated when gate files change on disk under the same tree', () => {
    writeStamp(dir, cfg, 'full');
    writeFileSync(path.join(dir, 'scripts/gate/gate.js'), 'edited, uncommitted');
    assert.equal(fullStatus(dir, cfg).ok, false);
  });

  it('refuses a dirty tree and reports an unknown revision', () => {
    writeFileSync(path.join(dir, 'src/a.ts'), 'uncommitted');
    assert.equal(writeStamp(dir, cfg, 'full'), 'dirty');
    assert.ok(fullStatus(dir, cfg).line.includes('dirty'));
    assert.equal(fullStatus(dir, cfg, 'nope').ok, false);
  });
});

describe('gate:full on a branch with an open pull request', () => {
  const cli = path.resolve(import.meta.dirname, 'dist/gate-stamp.js');
  /** Runs `ensure` in the temporary repo with a stand-in `gh` that answers with the given pull request state. */
  function ensure(state, ...args) {
    const bin = mkdtempSync(path.join(tmpdir(), 'gate-gh-'));
    writeFileSync(
      path.join(bin, 'gh'),
      state ? `#!/bin/sh\necho ${state}\n` : '#!/bin/sh\nexit 1\n',
      {
        mode: 0o755,
      },
    );
    writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({
        name: 'x',
        gateStamp: { gateFiles: ['scripts/gate'], fullCommand: 'echo RAN' },
      }),
    );
    git('add', '-A');
    git(
      '-c',
      'user.name=t',
      '-c',
      'user.email=t@t',
      'commit',
      '-q',
      '--allow-empty',
      '-m',
      'config',
    );
    const result = spawnSync(process.execPath, [cli, 'ensure', ...args], {
      cwd: dir,
      env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}` },
      encoding: 'utf8',
    });
    rmSync(bin, { recursive: true, force: true });
    return result;
  }

  it('refuses to start the full run and says what to do instead', () => {
    const result = ensure('OPEN');
    assert.equal(result.status, 1);
    assert.doesNotMatch(result.stdout, /RAN/);
    assert.match(result.stdout, /pull request is already open.*push.*--again/s);
  });

  it('runs it with --again, and with no open pull request or no answer from gh', () => {
    assert.match(ensure('OPEN', '--again').stdout, /RAN/);
    assert.match(ensure('MERGED').stdout, /RAN/);
    assert.match(ensure(null).stdout, /RAN/);
  });
});

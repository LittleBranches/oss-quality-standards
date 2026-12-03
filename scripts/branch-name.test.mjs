/**
 * Tests for the shared branch-name check. Run with `npm run test:smart-gate` (builds first).
 * The CLI tests run the compiled file as the git hooks do, in a throwaway folder.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { checkBranchName, isExempt, loadExempt, run } from './dist/branch-name.js';

const BUILT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist', 'branch-name.js');

describe('checkBranchName: names that conform', () => {
  for (const name of [
    'fix/20261202-840-drop-legacy-entries',
    'feature/20261125-977-board-timeline-ticks',
    'docs/20261201-1026-details-drawer-standard',
    'chore/20261203-other-1168-side-nav',
    'refactor/20261203-7-x',
  ]) {
    it(name, () => assert.deepEqual(checkBranchName(name), { ok: true }));
  }

  it('main is always exempt', () => assert.deepEqual(checkBranchName('main'), { ok: true }));
});

describe('checkBranchName: names that do not', () => {
  const reasonOf = (name, exempt) => {
    const result = checkBranchName(name, exempt);
    assert.equal(result.ok, false, name);
    return result;
  };

  it('no issue number: says so and suggests where to put it', () => {
    const result = reasonOf('docs/20261201-board-deprecations');
    assert.match(result.reason, /no issue number/);
    assert.match(
      result.hint,
      /git branch -m docs\/20261201-board-deprecations docs\/20261201-<issue>-board-deprecations/,
    );
  });

  it('a slug that merely starts like a word is not an issue number', () => {
    reasonOf('feature/20261125-drag-and-drop-migration');
    reasonOf('chore/20261009-engine-room-real-tests');
  });

  it('a number glued to letters is not an issue number', () => reasonOf('fix/20261201-2fa-login'));

  it('no date', () => assert.match(reasonOf('fix/840-drop-legacy').reason, /no date/));

  it('a prefix that is not in the standards', () => {
    assert.match(reasonOf('claude/board-item-icon-ac71c5').reason, /allowed prefix/);
    assert.match(reasonOf('wip/20261203-840-x').reason, /allowed prefix/);
  });

  it('no slash at all', () => assert.match(reasonOf('hotfix').reason, /allowed prefix/));

  it('a missing or uppercase slug', () => {
    assert.match(reasonOf('fix/20261202-840-').reason, /slug/);
    assert.match(reasonOf('fix/20261202-840-Drop').reason, /slug/);
  });
});

describe('exemptions', () => {
  it('match exactly, or by a prefix ending in *', () => {
    assert.equal(isExempt('auto-ingest-gmail', ['auto-ingest-gmail']), true);
    assert.equal(isExempt('chore/session-wrap-2026-12-03-x', ['chore/session-wrap-*']), true);
    assert.equal(isExempt('chore/other', ['chore/session-wrap-*']), false);
  });

  it('let a configured branch pass the check', () => {
    assert.equal(
      checkBranchName('chore/session-wrap-2026-12-03-x', ['chore/session-wrap-*']).ok,
      true,
    );
    assert.equal(checkBranchName('chore/session-wrap-2026-12-03-x').ok, false);
  });
});

describe('the CLI, as the hooks call it', () => {
  let dir;
  let cliPath;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'branch-name-'));
    // Consumers receive the compiled file as branch-name.mjs, so run it the same way.
    cliPath = path.join(dir, 'branch-name.mjs');
    copyFileSync(BUILT, cliPath);
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const cli = (args) =>
    spawnSync(process.execPath, [cliPath, ...args], { cwd: dir, encoding: 'utf8' });

  it('check exits 0 for a good name and says nothing', () => {
    const result = cli(['check', 'fix/20261202-840-drop-legacy-entries']);
    assert.equal(result.status, 0);
    assert.equal(result.stderr, '');
  });

  it('check exits 1 for a bad name and explains how to fix it', () => {
    const result = cli(['check', 'docs/20261201-board-deprecations']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /refusing/);
    assert.match(result.stderr, /git branch -m/);
    assert.match(result.stderr, /--no-verify/);
  });

  it('check reports every bad name in one run, and still passes the good ones', () => {
    const result = cli(['check', 'fix/20261202-840-ok', 'docs/20261201-a', 'chore/20261201-b']);
    assert.equal(result.status, 1);
    assert.equal((result.stderr.match(/refusing/g) ?? []).length, 2);
  });

  it('warn explains but always exits 0', () => {
    const result = cli(['warn', 'docs/20261201-board-deprecations']);
    assert.equal(result.status, 0);
    assert.match(result.stderr, /warning/);
  });

  it('reads the repo exemptions from package.json', () => {
    writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({ branchNames: { exempt: ['chore/session-wrap-*'] } }),
    );
    assert.equal(cli(['check', 'chore/session-wrap-2026-12-03-x']).status, 0);
    assert.equal(cli(['check', 'chore/other-thing']).status, 1);
  });

  it('a missing or broken package.json means no exemptions, not a crash', () => {
    assert.deepEqual(loadExempt(dir), []);
    writeFileSync(path.join(dir, 'package.json'), '{ not json');
    assert.deepEqual(loadExempt(dir), []);
    mkdirSync(path.join(dir, 'nested'));
    assert.equal(cli(['check', 'main']).status, 0);
  });

  it('no mode or no branch is a usage error (exit 2)', () => {
    assert.equal(cli([]).status, 2);
    assert.equal(cli(['check']).status, 2);
    assert.equal(cli(['bogus', 'x']).status, 2);
  });

  it('run() returns the code and writes through the given function', () => {
    const lines = [];
    assert.equal(
      run(['check', 'main'], (line) => lines.push(line)),
      0,
    );
    assert.deepEqual(lines, []);
    assert.equal(
      run(['check', 'nope'], (line) => lines.push(line)),
      1,
    );
    assert.ok(lines.length > 0);
  });
});

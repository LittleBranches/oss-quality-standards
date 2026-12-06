---
id: quality-gate
title: Quality Gate
sidebar_position: 7
---

# Quality Gate — Expanded Guide

> The rules are in [AGENTS.md §3](./AGENTS.md#3-quality-gate). This page covers setup for a new repo, troubleshooting, and how to add or remove checks.

---

## Adding the gate to a new repo

**1. Copy the scripts**

```sh
cp scripts/quality-gate.js <new-repo>/scripts/
cp scripts/check-structure.js <new-repo>/scripts/   # only if the repo has components
```

For the banned content check, copy `check-banned-content.js` from `oss-quality-standards-private`.

**2. Add npm scripts to `package.json`**

```json
{
  "scripts": {
    "check": "node scripts/quality-gate.js --fix",
    "check:verify": "node scripts/quality-gate.js --verify"
  }
}
```

**3. Add the pre-push hook**

Create `.githooks/pre-push`:

```sh
#!/bin/sh
npm run check:verify
```

Make it executable and configure git to use the folder:

```sh
chmod +x .githooks/pre-push
git config core.hooksPath .githooks
```

**4. Add to CI**

```yaml
# .github/workflows/ci.yml
- name: Quality gate
  run: npm run check:verify
  env:
    CI: true # enables Storybook build automatically
```

---

## Troubleshooting

### Gate passes locally but fails in CI

Most common cause: you ran `npm run check` (with `--fix`) locally, which auto-formatted files. CI runs `check:verify` (read-only) and sees the unformatted originals.

Fix: always run `npm run check:verify` before pushing, not `npm run check`.

Second cause: Node.js version mismatch. CI uses a pinned version; locally you may be on a different one. Check `.nvmrc` or the `engines` field in `package.json`.

### Prettier keeps re-failing after `fm:fix`

The editor's auto-formatter is applying different rules than Prettier. Check that the editor is picking up `.prettierrc` and not using its own defaults. In VS Code, set `"editor.defaultFormatter": "esbenp.prettier-vscode"` and `"editor.formatOnSave": true`.

### ESLint fails with "0 warnings allowed" on a line you didn't write

The gate runs ESLint with `--max-warnings 0`, which treats warnings as errors. If the warning is a genuine false positive, suppress it with a targeted inline disable:

```ts
// eslint-disable-next-line react-hooks/exhaustive-deps
}, []);
```

Never use `eslint-disable-file` — it silences all warnings in the file and hides real issues.

### Structure check flags a file that should be allowed flat

Add the filename pattern to `isAllowedFlat` in `scripts/check-structure.js`:

```js
const isAllowedFlat = (filename) =>
  ALLOWED_FLAT_FILES.has(filename) ||
  filename.startsWith('use-') ||
  filename.endsWith('.stories.tsx') ||
  filename.startsWith('your-new-pattern'); // ← add here
```

Document the reason in a comment so the next person knows why it's allowed.

### tsup build fails but `tsc --noEmit` passes

`tsc --noEmit` only checks types — it doesn't run the bundler. tsup may fail for separate reasons: missing peer dependencies, incorrect `exports` config in `package.json`, or a file that imports from a path that exists locally but isn't in the published bundle. Read the tsup output carefully — it usually names the problematic import.

---

## Yalc dependency-resolution leniency

ESLint, TypeScript, Tests, tsup build, and Storybook build all resolve modules, so any of them can fail because of an unrelated, in-progress breaking change in a package this repo links live via [yalc](https://github.com/wclr/yalc) — not because of a real regression in this repo's own changes. The gate can tell these apart:

- After each of those five steps, if it failed **and** its output mentions the name of a package currently listed in this repo's `yalc.lock`, the gate prints a warning and treats the step as passed instead of failing the push.
- This is a **path-based** signal (does the failure implicate a yalc-linked package by name?), not a match against any tool's exact error wording (`Could not resolve`, `Module not found`, `Cannot find module`, …), which differs across bundlers and versions and would be fragile to key on directly.
- **This leniency never applies in CI** (`process.env.CI === 'true'`) — merged code still has to build and pass correctly for real consumers. It only affects the developer's own local pre-push run.
- No auto-remediation happens (no automatic `yalc` re-sync, reinstall, or retry) — the gate only decides whether to block the push, nothing more. Re-syncing the yalc link remains a manual step.

If a repo has no `yalc.lock` at all, this has no effect — `isLikelyYalcFailure` always returns `false` and every failure blocks as before.

This same detection is available to smart-gate consumers via `loadYalcLinkedPackages` / `isLikelyYalcFailure` in `smart-gate-core.ts` (kept in sync by hand with the copy inlined in this file, since this file is meant to be a self-contained, standalone copy).

---

## Adding a new check

All checks are steps in `scripts/quality-gate.js`. To add one:

```js
// Add after the existing checks, before the summary block
if (!run('My new check', 'node scripts/my-check.js', { fatal: false })) {
  failures.push('My new check — description of what failed and how to fix it');
}
```

Guidelines:

- Use `fatal: false` so the gate continues and reports all failures at once rather than stopping at the first.
- Keep the failure message actionable — tell the developer exactly what to run to fix it.
- If the check is optional (like Storybook), gate it behind a flag or an `existsSync` check.

---

## Validate in a real consumer before done

Automated checks (types, lint, tests, build) confirm the package is internally consistent and its own test suite passes. They cannot catch everything that only surfaces once the built package is actually consumed by a real app — a wrong `exports` path, a peer-dependency mismatch, a subtly broken bundle output, or a runtime error that only appears once real app code imports and renders the change.

Before considering a library change done, link the built package into a real consumer app locally and rebuild it there, then confirm the change behaves as expected — not just that the package's own gate is green. This is a local dev-loop step, distinct from publishing to a registry (see [`AGENTS.md` §1.2](./AGENTS.md#1-ai-collaboration-protocol)), which still requires its own separate approval.

The concrete mechanism varies by repo and tooling. One common approach: link the local package into a consumer app with a local-package tool such as [`yalc`](https://github.com/wclr/yalc) (push the package, then reinstall and rebuild in the consumer), but `npm link`, a workspace `file:` dependency, or any other local-linking mechanism a repo already uses works equally well. The requirement is the validation step itself, not any specific tool.

This step is manual and sits outside `scripts/quality-gate.js` — it requires a real consumer app and human judgment about whether the result is correct, the same way visual verification does. Treat it as part of "done," not an optional nice-to-have: a change that only passes its own package's automated gate but has never been exercised inside a real consumer has not actually been validated end-to-end.

---

## Branch-name check

Every branch is named `<type>/<YYYYMMDD>-<issue>-<slug>` (see [section 2.1](./AGENTS.md#21--branch-naming)). The check is one shared module, `branch-name.ts`, compiled and copied into each consumer as `scripts/branch-name.mjs` by `scripts/sync-smart-gate.js`, with the gate modules. It is also a small CLI:

```sh
node scripts/branch-name.mjs check <branch> [...]   # exit 1 and explain when a name does not conform
node scripts/branch-name.mjs warn <branch>          # explain, but always exit 0
```

A repo lists the branches it exempts in `package.json`; `main` is always exempt. A pattern is an exact name or a prefix ending in `*`:

```json
{ "branchNames": { "exempt": ["chore/session-wrap-*"] } }
```

### Block at push: `.githooks/pre-push`

After the loop that reads the pushed refs, collect the branch names of the refs that are not deletes (a delete must always be allowed, so a badly named branch can still be removed) and check them before the gate or the pass stamp:

```sh
zero=0000000000000000000000000000000000000000
BRANCHES=""
while read -r local_ref local_sha remote_ref remote_sha; do
  # ... the loop the hook already has ...
  if [ "$local_sha" != "$zero" ]; then
    case "$remote_ref" in refs/heads/*) BRANCHES="$BRANCHES ${remote_ref#refs/heads/}" ;; esac
  fi
done

if [ -n "$BRANCHES" ] && [ -f scripts/branch-name.mjs ]; then
  # shellcheck disable=SC2086
  "$NODE" scripts/branch-name.mjs check $BRANCHES || exit 1
fi
```

### Warn at checkout: `.githooks/post-checkout`

Git runs `post-checkout` after `git checkout`, `git switch` and `git worktree add`, so a badly named branch is flagged the moment it is created or opened. Git has no hook that blocks creating a branch or a worktree, so this hook only warns:

```sh
#!/usr/bin/env sh
# $3 is 1 for a branch checkout (and for git worktree add), 0 for a file checkout.
[ "$3" = 1 ] || exit 0
branch=$(git symbolic-ref -q --short HEAD) || exit 0   # detached HEAD: nothing to name
NODE=$(command -v node 2>/dev/null) || exit 0
[ -f scripts/branch-name.mjs ] && "$NODE" scripts/branch-name.mjs warn "$branch"
exit 0
```

### What it cannot do

- It does not stop creating a worktree, and it cannot check a worktree's folder name. Create worktrees from the branch name so the folder carries the same string.
- A hook can be bypassed (`git push --no-verify`), and a branch created on the hosting site never passes through a local hook.
- It checks the form of the name, not that the number is a real, open ticket.

## Smart gate (consumer repos only)

The smart gate is an opt-in mode that skips heavy steps when the changed files
don't require them. It is a **consumer-repo feature** — not active in this
repository. To use it, copy `scripts/smart-gate-core.js` into a target repo and
wire the `--smart` flag into that repo's quality gate. Once enabled, it is
typically used in the pre-push hook only; CI always runs the full gate.

### How it works

**A merge of the default branch into a pushed branch** is recognised first (`basis: merge-resolution`): when the only
unpushed commit is that merge, the changed files are those both sides changed, plus any the merge commit left different from
both. A conflict resolved in one Markdown file runs no tests and no builds. It can miss two changes in different files that
break each other's behaviour: the type check still runs, and the next full gate catches the rest.

Otherwise the gate resolves the diff with four fallbacks in order:

1. **Upstream tracking branch** — `git diff --name-only @{u}...HEAD` — most precise,
   only shows commits not yet pushed to the remote branch.
2. **Nearest remote base** — a branch with no upstream yet (its first push) is compared with the nearest commit that
   some remote branch already has: of every remote branch, the one that leaves the fewest commits only on this branch.
   A branch cut from `main` gives `main`'s tip; a branch stacked on another pushed branch gives that branch's tip, so
   the files of the branch underneath are not counted again and the push does not fall into the full suite. A remote
   branch that already holds HEAD itself is skipped, since it would report no changed files and run no tests.
3. **Merge-base** — `git diff --name-only $(git merge-base HEAD main) HEAD` (tries a local `main`, then `master`) — when
   there is no remote branch to compare with.
4. **Fallback** — diff resolution failed; the full gate runs as a safe default.

The timing header prints which one was used (`basis: merge-resolution`, `upstream`, `nearest-remote`, `merge-base` or `fallback`).

Once the diff is known, each heavy step is evaluated independently:Once the diff is known, each heavy step is evaluated independently:

| Step            | Triggered when                                                                                                                                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tests           | Skipped only when all files match the skip-only list; targeted when `src/` changed (co-located `.test.ts`); full suite if more than 25 changed files bear on tests (files on the skip-only list do not count) or if no `src/` files changed |
| tsup build      | `src/`, `tsup.config.ts`, `tsconfig.json`, or `package.json` changed                                                                                                                                                                        |
| Storybook build | `src/`, `*.stories.ts`, `*.stories.tsx`, or `.storybook/` changed                                                                                                                                                                           |

Markdown files alone trigger neither build step.

Core static checks (banned content, structure, prettier, eslint, tsc) always run.

### Flags

> **Note:** These flags are only available in consumer repos that have copied and
> wired `smart-gate-core.js` into their own `quality-gate.js`. They do not apply
> to this repository's canonical `scripts/quality-gate.js`.

| Flag            | Effect                                                   |
| --------------- | -------------------------------------------------------- |
| `--smart`       | Enable smart mode (skip untriggered heavy steps)         |
| `--full`        | Force full gate (overrides `--smart`)                    |
| `--log-metrics` | Append a JSON timing record to `scripts/gate-timing.log` |

### npm scripts

```json
{
  "check:verify:smart": "node scripts/quality-gate.js --verify --smart --storybook",
  "check:verify:full": "node scripts/quality-gate.js --verify --storybook"
}
```

### Adding smart mode to a new repo

**1. Copy the shared core module**

Run the sync script from `oss-quality-standards`:

```sh
node scripts/sync-smart-gate.js /path/to/new-repo
```

This copies `scripts/smart-gate-core.js` to the consumer's `scripts/` folder.

**2. Wire the import at the top of `quality-gate.js`**

```js
import {
  FULL_FILE_THRESHOLD,
  resolveChangedFiles,
  evaluateTriggers,
  resolveTargetedTests,
} from './smart-gate-core.js';
```

**3. Add smart-mode flags and orchestration** (see `giselle-mui/scripts/quality-gate.js`
for the full reference implementation).

**4. Update the pre-push hook**

```sh
npm run check:verify:smart
```

**5. Add to `.gitignore`**

```
# Smart gate telemetry log — local only
scripts/gate-timing.log
```

### Sync rule — non-negotiable

Any PR that changes smart-gate behavior in a consumer repo must:

1. Run `node scripts/sync-smart-gate.js <consumer-repo-path>` to keep the vendored
   `smart-gate-core.js` in sync with the canonical source.
2. Include timing evidence in the PR description:
   - Baseline full gate timing on the same change set
   - Smart gate timing on the same change set
   - Step-level executed/skipped summary from the timing output

### Acceptance criteria (pilot: giselle-mui)

- ≥30% median pre-push time reduction vs the full gate.
- Zero increase in CI false negatives.
- Rollback trigger: 2 consecutive PRs failing CI due to smart-gate misclassification.
- Rollout to the next repo only after 5 successful pilot PRs in giselle-mui.

---

## Removing or skipping a check temporarily

Never remove a check from the script without branch owner approval. If a check is temporarily broken (e.g. a flaky test in CI), gate it behind an environment variable rather than deleting it:

```js
if (!process.env['SKIP_TESTS']) {
  if (!run('Tests (vitest)', 'npm test', { fatal: false })) {
    failures.push('Tests — fix failing tests above');
  }
}
```

Set `SKIP_TESTS=1` in CI until the flakiness is resolved, then remove the env var. This makes the skip explicit and visible rather than a silent code deletion.

## Two-tier pass stamp (`gate-stamp`)

A local pre-push gate that re-verifies unchanged code on every push is slow, and a full gate that is only a manual command can be forgotten. `scripts/gate-stamp.ts` gives every repo the same two-tier flow:

| Tier      | Runs                                                  | Stamp   |
| --------- | ----------------------------------------------------- | ------- |
| Fast gate | on every push, related checks only                    | `smart` |
| Full gate | once per PR, before it opens: every test, every build | `full`  |

A stamp is a local file in the git common dir (`.git/quality-gate-stamps/`), keyed on the commit's **tree hash**, the hash of the gate's own files, the node major version and the lockfile hash. Any content, lockfile or gate change gives a new key, so a stamp can never vouch for different code. A `smart` stamp never satisfies a `full` check; a full pass also records the `smart` stamp. A dirty working tree is never stamped. Before the pull request opens, a new commit after the full stamp needs a new full run. Once it is open, nothing does: see [`AGENTS.md` §3.4](./AGENTS.md#34--once-the-pull-request-is-open).

### Contract every repo exposes

| npm script         | Meaning                                                                                                                                        | Exit            |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `gate:fast`        | the repo's own pre-push checks, then `gate-stamp.mjs write`                                                                                    | 0 pass          |
| `gate:full`        | `gate-stamp.mjs ensure`: runs the repo's full checks when the full stamp is missing; refused while a pull request is open, unless `-- --again` | 0 pass          |
| `gate:full:status` | `gate-stamp.mjs status`: one line, runs no checks                                                                                              | 0 stamp present |

Each repo keeps its own list of checks behind these names, and declares in `package.json`:

```json
"gateStamp": {
  "gateFiles": ["scripts", "package.json", ".githooks/pre-push"],
  "fullCommand": "npm run check:verify:full"
}
```

`fullCommand` must run the complete gate and finish with `node scripts/gate-stamp.mjs write --full` (only on success). The pre-push hook calls `node scripts/gate-stamp.mjs check <shas>` first and skips the gate when every pushed tree is stamped.

### One source, no drift

`gate-stamp.ts` is the only source. `node scripts/sync-smart-gate.js <repo>...` builds it and copies `scripts/gate-stamp.mjs` into each consumer (or into `gateStamp.dir` from its `package.json`; `--only-gate-stamp` skips `smart-gate-core.js`); `node scripts/sync-smart-gate.js --check <repo>...` exits 1 when a copy differs, and `node scripts/gate-stamp.mjs version` prints the module version. Trade-off: consumers hold a copy (they stay installable and offline, with no package to publish or consume), so a change to the module needs one sync PR per consumer.

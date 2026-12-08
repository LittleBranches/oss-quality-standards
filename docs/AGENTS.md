---
id: AGENTS
title: AGENTS.md — Full Barrel
sidebar_position: 1
---

# LittleBranches OSS Quality Standards — AGENTS.md

> **Universal reviewer instructions for any AI model.**
> Load this file once at the start of a session to enforce all quality rules
> across all LittleBranches repositories.
>
> **Trigger phrase (copy-paste into any chat):**
> "Load reviewer instructions from AGENTS.md in LittleBranches/oss-quality-standards"

Raw URL for agents:
`https://raw.githubusercontent.com/LittleBranches/oss-quality-standards/main/docs/AGENTS.md`

---

## Scope — React + MUI (current)

These rules target **React projects using MUI (Material UI)**. Rules that reference `.tsx` files, MUI theme tokens, `sx`, `forwardRef`, `styled()`, or `@testing-library/react` apply only in that context.

Rules in §1–§4 (AI Collaboration Protocol, Branch Hygiene, Quality Gate, PR Review Workflow), §11 (Definition of Done), §15 (Component Refactor Conventions), and §T (TypeScript Type Ownership) are **framework-agnostic** and apply to any LittleBranches repository regardless of stack.

> **Vue and Angular equivalents are planned.** When those rule sets are added, they will follow the same barrel structure and be loadable via their own trigger phrases. Until then, apply only the framework-agnostic sections (§1–§4, §11) to non-React repositories.

---

## How to use this file

This file contains all enforceable rules. Load it and you have everything needed to review a PR, enforce quality checks, or execute any task in a LittleBranches repository.

The `docs/` folder in this repo contains expanded guides for each section below. They are for humans browsing the site and for agents that need more context on a specific rule. Consult them when the rule alone is not enough:

| You need                                                                                                                  | Fetch this doc                                |
| ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| What to look for when reviewing a PR (priority order, full checklist)                                                     | `docs/code-review-guide.md`                   |
| Real ✅/❌/⚠️/⏸️ response examples, edge cases for review threads                                                         | `docs/pr-review-workflow.md`                  |
| Gray area decisions on what requires approval vs what AI can do freely                                                    | `docs/ai-collaboration-protocol.md`           |
| What N/A means on the DoD checklist, common "not done" patterns                                                           | `docs/definition-of-done.md`                  |
| Migration steps, barrel export examples, scaffolding a new component, standalone-vs-sub-component test, promotion trigger | `docs/component-structure.md`                 |
| Setup for a new repo, troubleshooting a failing gate check                                                                | `docs/quality-gate.md`                        |
| Suffix vocabulary, 4-criterion naming test, category patterns, element-first handler naming, `Inputs` prop-bag naming     | `docs/naming-conventions.md`                  |
| Three-tier doc architecture, zero-personal-data rule, story conventions                                                   | `docs/documentation-strategy.md`              |
| sx array-safety, `...other` passthrough, icon slots, `shouldForwardProp`                                                  | `docs/component-api-contract.md`              |
| WCAG 2.2 AA rules, focus rings, ARIA patterns, eye-button rule                                                            | `docs/accessibility.md`                       |
| Vitest patterns, style test pattern, coverage requirements, mock rules                                                    | `docs/testing.md`                             |
| TypeScript type ownership (companion file, promotion rule, entry points)                                                  | `docs/typescript-conventions.md`              |
| Script language choice, per-language minimums, verification                                                               | `docs/script-authoring.md`                    |
| Decomposing cascading state-sync logic, refactor sequencing, extracting demo/fixture data                                 | `docs/component-refactor-conventions.md`      |
| Extracting Grid/layout literals, motion `variants`/`animate`/`transition`/`style`, single scalar/enum-token props         | `docs/component-configuration-conventions.md` |

Raw base URL for expanded docs:
`https://raw.githubusercontent.com/LittleBranches/oss-quality-standards/main/docs/<filename>`

---

## Session triggers

Use these commands in any AI chat session to start a specific workflow:

| Command                 | What it does                                                                                                                                                                      | Full procedure               |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `review pr <N>`         | Perform an initial code review: read every changed file, check against §5–§12, submit findings via the GitHub reviews API with inline comments.                                   | `docs/code-review-guide.md`  |
| `respond pr review <N>` | Respond to an existing Copilot review: gather all threads, triage each one (✅ / ❌ / ⚠️ / ⏸️), fix valid issues in one batch commit, post follow-up replies with the commit SHA. | `docs/pr-review-workflow.md` |

These two commands are distinct. `review pr <N>` makes you the reviewer. `respond pr review <N>` makes you the branch owner's assistant working through Copilot's threads.

---

## Table of Contents

1. [AI Collaboration Protocol](#1-ai-collaboration-protocol)
2. [Branch Hygiene](#2-branch-hygiene)
3. [Quality Gate](#3-quality-gate)
4. [PR Review Workflow](#4-pr-review-workflow)
5. [Component Structure Rules](#5-component-structure-rules)
6. [Component API Contract](#6-component-api-contract)
7. [Naming Conventions](#7-naming-conventions)
8. [Documentation Strategy](#8-documentation-strategy)
9. [Accessibility](#9-accessibility)
10. [Testing](#10-testing)
11. [Definition of Done](#11-definition-of-done)
12. [Sensitive File Encryption](#12-sensitive-file-encryption)
13. [Private Extension](#13-private-extension)
14. [Script Authoring](#14-script-authoring)
15. [Component Refactor Conventions](#15-component-refactor-conventions)
16. [Component Configuration Conventions](#16-component-configuration-conventions)

T. [TypeScript Type Ownership](#t--typescript-type-ownership)

---

## 1. AI Collaboration Protocol

### 1.1 — What AI can do without asking

- Read files, grep, run `git status / log / diff` (read-only git commands).
- Write or edit files that are part of the current task.
- Create commits when the branch owner says "commit" or equivalent.
- Create a PR when the branch owner gives an explicit green light.
- Respond to review threads (Phase 2 of the PR workflow).
- Push commits **on a branch** (never to `main` or `master` directly).

### 1.2 — What requires explicit branch owner approval

- Creating a new branch (state the branch name and why, then wait).
- Force-pushing any branch.
- Merging a PR.
- Closing or re-opening a PR or issue.
- Resolving review threads (branch owner resolves; AI only replies).
- Deleting a branch.
- Changing CI/CD pipeline or workflow files.
- Bumping dependency versions unless that was the stated task.
- Publishing to npm or any registry.

### 1.3 — What AI must never do

- Push directly to `main` or `master`.
- Merge, squash, or rebase without explicit instruction.
- `git push --force` (only `--force-with-lease` and only when explicitly asked).
- Resolve its own review threads.
- Skip pre-commit or pre-push hooks (`--no-verify` is forbidden).
- Auto-generate or auto-populate a PR description using the GitHub UI Copilot button — all PRs must be created via `gh pr create` from the terminal.
- Make "cleanup" changes unrelated to the task at hand.
- Introduce new dependencies without listing and explaining them first.
- **Run the quality gate proactively.** The pre-push hook runs it on every push. Running it by hand during normal work slows the developer down and adds no safety. The one standing exception is the single full run per pull request in a repo that records a full pass. See §3.3.
- **Name or path-reference a private repository in any content posted to a public repository** — a commit, PR description, issue/PR body or comment, or committed doc — even generically-worded content that would let a reader infer a private repo's existence or structure. Describe anything sourced from a private context generically instead (e.g. "settled in an internal design session," "a private consuming app"). This applies beyond what any local banned-content scanner catches: that scanner only covers committed files, not content posted live to an issue/PR/comment. See §12/§13 for the enforced denylist.

---

## 2. Branch Hygiene

### 2.1 — Branch naming

| Prefix      | Commit type | When                                      |
| ----------- | ----------- | ----------------------------------------- |
| `feature/`  | `feature`   | New functionality                         |
| `fix/`      | `fix`       | Bug fixes                                 |
| `chore/`    | `chore`     | Tooling, config, build, dependencies      |
| `docs/`     | `docs`      | Documentation only                        |
| `data/`     | `data`      | Data-only changes (no logic, no config)   |
| `refactor/` | `refactor`  | Code restructure with no behaviour change |
| `test/`     | `test`      | Adding or updating tests only             |
| `style/`    | `style`     | Formatting, white-space (no logic change) |

Every branch name is `<type>/<YYYYMMDD>-<issue>-<slug>`: the prefix from the table, the date the work started, the ticket number, and a short lowercase slug. For example `fix/20261202-840-drop-legacy-entries`. When the ticket is not in the repo's own tracker, name the tracker too (`other-1168`). If there is no ticket yet, create the ticket first. The worktree folder for a branch carries the same string without the type prefix.

The name is the only link between a local branch and its ticket, and it is what tools use to link a pull request to its issue. A branch with no number cannot be told apart from stale work.

A repo can exempt branches that have no ticket by design in `package.json` (`"branchNames": { "exempt": ["chore/session-wrap-*"] }`). `main` is always exempt. The [branch-name check](./quality-gate.md#branch-name-check) enforces the rule in the git hooks.

### 2.2 — Commit conventions (Conventional Commits)

Format: `<type>(<scope>): <description>`

| Type       | When                                      |
| ---------- | ----------------------------------------- |
| `feature`  | New feature                               |
| `fix`      | Bug fix                                   |
| `chore`    | Tooling, config, build, deps              |
| `docs`     | Documentation only                        |
| `data`     | Data-only changes (no logic, no config)   |
| `refactor` | Code change with no behaviour change      |
| `test`     | Adding or updating tests                  |
| `style`    | Formatting, white-space (no logic change) |

- Subject line ≤ 72 characters, imperative mood.
- Every commit on a branch must be **related to that branch's stated purpose**.

### 2.3 — Moving unrelated commits

If a commit does not belong on its current branch:

1. Identify the correct branch category.
2. Cherry-pick onto the correct branch (create it from `main` if needed).
3. Drop the commit from the original branch via `git rebase -i`.
4. Force-push the original branch with `--force-with-lease` **only if it has no open PR**. If it does have an open PR, ask the branch owner before force-pushing.

---

## 3. Quality Gate

The quality gate must be **fully green** before a PR is created. A red gate is a blocker — do not request PR creation.

### 3.1 — Running the gate

```sh
npm run check          # auto-fix Prettier + ESLint, then verify all
npm run check:verify   # read-only — no auto-fix (used in CI and pre-push)
```

### 3.2 — Checks (in order)

| Step | Tool                           | What it catches                                                                                                                      |
| ---- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| 0a   | Banned content scan            | Proprietary identifier names in `src/`; internal project references in `src/` and `docs/`. Full list in the private AGENTS.md (§12). |
| 0b   | Structure check                | Flat component files under layer folders                                                                                             |
| 1    | Prettier                       | Formatting                                                                                                                           |
| 2    | ESLint `--max-warnings 0`      | react-hooks, unused-imports, TypeScript rules                                                                                        |
| 3    | `tsc --noEmit`                 | Type errors                                                                                                                          |
| 4    | Vitest                         | Unit tests                                                                                                                           |
| 5    | tsup build                     | Library compilation and tree-shaking                                                                                                 |
| 6    | Storybook build                | Broken stories (CI only; opt-in locally with `--storybook`)                                                                          |
| 7    | `npm audit --audit-level=high` | High and critical dependency vulnerabilities (CI only; run manually with `npm audit` when adding or updating dependencies)           |

Steps 0a and 0b only apply in repos that include those scripts. If `scripts/check-banned-content.js` or `scripts/check-structure.js` are absent, skip those steps.

Step 7 (`npm audit`) is CI-only and is not part of the pre-push hook. Run it manually whenever a dependency is added or updated, or when the CI report flags a vulnerability.

### 3.3 — When AI runs the gate

The pre-push hook runs the repo's smart (affected-only) gate on every `git push` and blocks the push if a check fails. Read the hook before relying on it: some hooks only check the branch name, and there the gate runs only when someone runs it.

- **During normal work, AI does not run the gate.** It runs the typecheck, the tests of the folders it changed, and any quick check the repo's AGENTS.md lists for the kind of change it made. Then it pushes, and the push is the gate run.
- **One full run per pull request, where the repo asks for it.** A repo with a `gate:full:status` script requires one full pass per pull request. Run `npm run gate:full` once, before the branch's first push; its stamp lets the push skip its own run. Do not also run the smart gate: the full pass covers it.
- **Never gate the same tree twice, and never start a gate to find out what is wrong.** A gate takes minutes and stops at its first failing check. Find problems with the quick checks above; if a gate still fails, fix everything its output names, re-run only the failed checks, and run the gate once more.
- **Otherwise, run the gate only when the branch owner asks.**
- **Where CI does not run**, the local gate is the only evidence: say so in the pull request instead of implying CI passed.

If a repo has no pre-push hook, note this to the branch owner rather than substituting manual gate runs.

### 3.4 — Once the pull request is open

In a repo with a full gate (see the [two-tier pass stamp](./quality-gate.md#two-tier-pass-stamp-gate-stamp)), it runs **once, before the pull request opens**. After that no commit calls for it: not a conflict resolution, not a merge from the default branch, not a review fix. Commit and push; the pre-push hook is the gate. AI must not start a gate by hand for such a commit, and the full gate runs again only when the branch owner asks. This overrides any older wording that asks for a new full run after every commit.

---

## 4. PR Review Workflow

### Phase 0 — Branch hygiene (before anything else)

Run the full quality gate. All checks must be green. See §3.

### Phase 1 — PR creation

**1.1 — Wait for the green light**

Do not create a PR until the branch owner explicitly says so ("create the PR", "open it", "go ahead"). A general "finish the task" instruction is not a green light.

**Never use the GitHub UI to create PRs.** Always use:

```sh
gh pr create --title "<type>(<scope>): <short description>" --body "..."
```

**1.2 — PR description format**

Every PR must include all of these sections (from `.github/pull_request_template.md`):

- **What does this PR do?** — one paragraph, concrete deliverable
- **Why** — reason for the change (roadmap entry, issue, or conversation context)
- **Type of change** — matching checkbox from the template
- **Checklist** — all items ticked or explicitly N/A with a reason
- **Notes for reviewer** — non-obvious things the reviewer should check first

**1.3 — Trigger a Copilot review**

After creating the PR, check if `github-copilot[bot]` was auto-added as reviewer:

```sh
gh pr view <N> --json reviewRequests --jq '.reviewRequests[].login'
```

If not, add it via the GitHub UI: **PR → Reviewers → Request → Copilot**.

Do not proceed to Phase 2 until the review is submitted and threads are visible.

---

### Post-review — always post findings to the PR

After completing a review session, submit findings via the GitHub pull request reviews API — the same mechanism Copilot uses:

```sh
COMMIT=$(gh pr view <N> --repo <owner>/<repo> --json headRefOid --jq '.headRefOid')
gh api --method POST /repos/<owner>/<repo>/pulls/<N>/reviews \
  --input - <<EOF
{
  "commit_id": "$COMMIT",
  "event": "COMMENT",
  "body": "<overall verdict + general notes + footnote>",
  "comments": [{ "path": "<file>", "line": <N>, "side": "RIGHT", "body": "<finding>" }]
}
EOF
```

- Line-specific findings → `comments[]` inline on the exact file and line
- General notes, overall verdict, footnote → `body`
- Always `event: "COMMENT"` — never approve or request changes unilaterally
- Required even when there are no findings — submit with an empty `comments` array

Every review body must close with:

```
---
*Review by <GitHub username> · in collaboration with <model name>*
```

All file types are in scope — scripts, configuration files, stylesheets, and content files, not just component source files. See `docs/pr-review-workflow.md` for full detail.

---

### Phase 2 — Copilot review response (one thread at a time)

**2.1 — Gather all threads first**

```sh
gh api --paginate /repos/<owner>/<repo>/pulls/<N>/comments --jq \
  '[.[] | {id, path, line, body: .body[0:120]}] | sort_by(.path, .line)'
```

Read every thread in full before responding to any.

**2.2 — Respond to every thread — no exceptions**

Reply in the same thread (never a top-level PR comment). The path includes the **PR number** as
well as the comment id — omitting it returns 404:

```sh
gh api --method POST \
  /repos/<owner>/<repo>/pulls/<N>/comments/<comment-id>/replies \
  -f body="<response>"
```

| Verdict         | Format                                                                            |
| --------------- | --------------------------------------------------------------------------------- |
| Valid           | `✅ Valid. [reason] Will fix in the batch commit — [what changes].`               |
| Not valid       | `❌ Not valid. [why the concern does not apply here.]`                            |
| Partially valid | `⚠️ Partially valid. [what is right / what is wrong]. Will fix [the valid part].` |
| Needs context   | `⏸️ Needs branch owner input. [what is missing]. Holding this fix.`               |

**2.3 — Security and WCAG comments are always valid**

Any comment flagging an OWASP Top 10 vulnerability or a WCAG accessibility gap is **always treated as valid**.

**2.4 — Inline suggestion blocks**

Every GitHub Suggested Change block must be explicitly accepted or rejected. Accepted suggestions applied via UI must be squashed into the fix batch commit before pushing.

---

### Phase 3 — Fixing valid comments (one batch)

```sh
npm run check:verify
git add -A
git commit -m "fix: address PR #<N> review comments

- <file>: <what was fixed>"
git push origin <branch>
```

After the push, reply to each fixed thread:

```
Fixed in <7-char-SHA> — <one sentence: what changed and where>.
```

---

### Phase 4 — Post-fix state

- **Never resolve a review thread.** Only the branch owner resolves threads.
- If the fix batch changed the PR's scope: `gh pr edit <N> --body "<updated body>"`.

---

### Phase 5 — Branch owner sign-off

1. Read all thread follow-ups.
2. Click through commit SHAs to verify each fix.
3. Resolve threads they are satisfied with.
4. Flag incorrect fixes — AI responds and fixes.
5. Approve and merge (AI never merges unilaterally).

---

## 5. Component Structure Rules

### 5.1 — One component per folder

```
✅  src/components/<layer>/<category>/<name>/<name>.tsx
❌  src/components/<layer>/<category>/<name>.tsx
❌  src/components/<layer>/<name>.tsx
```

### 5.2 — Allowed flat files

`index.ts`, `index.tsx`, `types.ts`, `use-*` hooks, and `*.stories.tsx` group-level files are permitted flat.

### 5.3 — Barrel exports

Every component folder exposes a single `index.ts`. Consumers import from the folder, not from internal files.

### 5.4 — Naming conventions

- Folder: kebab-case (`metric-card/`)
- Main file: `<name>.tsx` (or role-based for deep nesting — see §5.5)
- Types: `types.ts` — props interface always in a separate file, never inline in the component
- Barrel: `index.ts`
- Tests: `<name>.test.ts`
- Style tests: `<name>.styles.test.ts`
- Stories: `<name>.stories.tsx`
- Styles: `<name>.styles.ts`
- Constants: `<name>.const.ts`
- Defaults: `<name>.defaults.tsx`
- Utilities: `<name>.utils.ts`
- Animations: `<name>.animations.ts`
- Story-specific styles (rare): `<name>.stories.styles.ts`
- Component docs: `README.md` + `roadmap.md`

### 5.5 — Required component folder contents

Every shipped component folder must contain:

| File                 | Created when   | Purpose                                                             |
| -------------------- | -------------- | ------------------------------------------------------------------- |
| `types.ts`           | Scaffold       | Props interface stub; filled in before `.tsx` is written            |
| `<name>.test.ts`     | Scaffold       | `it.todo` stubs first; replaced with real tests during TDD          |
| `README.md`          | Scaffold       | Why it exists, planned API, design decisions                        |
| `roadmap.md`         | Scaffold       | Planned improvements; updated as component evolves                  |
| `index.ts`           | Scaffold       | Stub barrel — filled in after implementation                        |
| `<name>.tsx`         | Implementation | Component file — its existence signals the component is implemented |
| `<name>.stories.tsx` | Implementation | Storybook stories                                                   |

Files not created until implementation begins: `.tsx`, `.styles.ts`, `.const.ts`, `.stories.tsx`.

**Role-based file naming** — when a component lives 3+ folder levels deep, name the file
after its role at that level, not the full component name:

```
src/components/inputs/button/toggle/icon/
  icon.tsx       ← role: "icon" (not toggle-icon-button.tsx)
  types.ts
  index.ts
```

Shallower components use the full folder name: `metric-card.tsx`, `radial-progress-card.tsx`.

### 5.6 — Standalone-vs-sub-component test

Before any structural work, decide: is this component **independently usable by a consumer**, or does it only make sense inside one specific parent?

| Signal                                                          | Role                                          |
| --------------------------------------------------------------- | --------------------------------------------- |
| Exported from the package's public barrel                       | Standalone — needs its own subfolder          |
| Marked "shipped" in a component inventory/tracking doc          | Standalone                                    |
| Marked "internal" in a component inventory/tracking doc         | Sub-component — needs its own named subfolder |
| Lives inside a parent component's own subfolder                 | Sub-component — needs its own named subfolder |
| Only imported by one sibling file in the same folder            | Sub-component — needs its own named subfolder |
| Has its own props type but is never consumed outside its folder | Sub-component — needs its own named subfolder |

Every sub-component extracted out of a parent gets its own further-nested subfolder — unconditionally, with no size or complexity threshold that changes this. A trivially small sub-component is not an exception: it still gets `<parent>/<child>/<child>.tsx` plus its own `index.ts`, never a flat sibling file dropped directly inside the parent's folder. This supersedes any reading of the rules above as permitting a flat-file fallback for a sub-component on the basis of how little it does.

Confusing the two roles produces the wrong folder depth and the wrong barrel exports for every step that follows. A standalone component is not automatically exported from the package's public barrel either — that is a separate, follow-on question. Full rationale for both: [`docs/component-structure.md`](./component-structure.md#deciding-whether-a-component-is-standalone-or-a-sub-component).

### 5.7 — Promotion trigger

When extracting a duplicated JSX pattern into its own component, do not promote it up the component tree speculatively. Keep it at the narrowest level it actually serves until a **second concrete caller** appears elsewhere in the codebase — only then rename, generalize, promote, and re-export. Full rationale: [`docs/component-structure.md`](./component-structure.md#promotion-trigger--wait-for-a-second-real-caller).

---

## 6. Component API Contract

### 6.1 — Props interface

Every component's props interface must extend the MUI root component's props (or `React.HTMLAttributes` for non-MUI components). Custom props go before the spread; the props type is exported from `index.ts`.

The props interface lives in `types.ts` — never inline in the component file. The barrel re-exports it:

```ts
// index.ts
export { MyCard } from './my-card';
export type { MyCardProps } from './types';
```

### 6.2 — `sx` array-safety

Always merge `sx` using array syntax so consumers can chain multiple `sx` values:

```ts
<Card sx={[{ p: 2 }, ...(Array.isArray(sx) ? sx : [sx])]} {...other} />
```

### 6.3 — `...other` passthrough

Always spread remaining props onto the root element. This forwards `data-*`, `aria-*`, event handlers, and future MUI props.

### 6.4 — No hardcoded colours

Use MUI theme tokens (`text.primary`, `background.paper`, `palette.divider`, etc.). Never use hex or RGB values.

### 6.5 — No `React.FC`

Use plain function declarations: `export function Foo({ ... }: FooProps) { ... }`

### 6.6 — No bare `<Box>` with semantic meaning

`<Box>` is a layout primitive only. Elements with roles, ARIA attributes, or meaningful visual styling must be named components.

### 6.7 — `shouldForwardProp` on styled components

Add `shouldForwardProp` for any custom prop that must not reach the DOM.

### 6.8 — `displayName`

Set `displayName` on every component, especially those returned from `forwardRef` or `memo`. This applies to every component regardless of export status or file-nesting depth — internal/unexported sub-components used only within a parent feature are not exempt.

### 6.9 — `ref` forwarding

Components that wrap a DOM element or MUI component must use `React.forwardRef`. This applies to every such component regardless of export status or file-nesting depth — internal/unexported sub-components used only within a parent feature are not exempt.

### 6.10 — Icon slots

Accept icons as `React.ReactNode`. Decorative icons must have `aria-hidden="true"`. Icon-only buttons must have an `aria-label` on the `<button>`, not on the icon.

### 6.11 — No `dangerouslySetInnerHTML`

Never use `dangerouslySetInnerHTML` in any component. If HTML content must be rendered from
a string, use a sanitisation library (e.g. DOMPurify) at the boundary before it enters the
component tree — the component itself must never perform raw HTML injection.

Any PR introducing `dangerouslySetInnerHTML` is a blocking security finding.

### 6.12 — Input component security

Input components (anything in the `inputs/` layer, or any component that accepts user-typed
content) must meet all of the following requirements. Violations are blocking security findings.

**URL props — block `javascript:` scheme**

Any prop that accepts a URL (`href`, `src`, `action`, `formAction`) must reject the
`javascript:` scheme. Validate at the component boundary before passing to the DOM:

```ts
function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url, window.location.href);
    return parsed.protocol !== 'javascript:';
  } catch {
    return false;
  }
}
```

If the prop value fails this check, render nothing or `'#'` and log a warning in development.

**`...other` on sensitive elements**

The `...other` spread is required for passthrough (§6.3), but on elements that load external
content (`<img>`, `<iframe>`, `<video>`, `<audio>`), `onError` and `onLoad` handlers from
`other` can be used to trigger code. For those elements:

- Accept `...other` as normal — do not block it
- Add a JSDoc note on the props interface warning consumers that event handlers on external
  content elements are their responsibility to sanitize

**Client-side validation is UX only**

Validation inside a component (min/max, pattern, required) is for user experience only.
It is never a security boundary. Components must never document or imply that their
validation prevents malicious input from reaching the server.

**Sensitive input types**

Password fields: must use `type="password"`. Must not expose the value in `data-*` attributes,
ARIA attributes, or any other DOM attribute that development tools or screen readers could
surface unintentionally.

**CSS injection via `sx`**

The `sx` prop must never accept raw user-provided strings as property values. Style values
derived from user input must be validated against an allowlist of safe values before being
passed into `sx`.

**OWASP reference**

For the complete front-end security checklist, consult:
[OWASP Top 10](https://owasp.org/www-project-top-ten/) and
[OWASP Testing Guide — Client-Side Testing](https://owasp.org/www-project-web-security-testing-guide/)

---

## 7. Naming Conventions

### 7.1 — The 4-criterion test

Before naming a component: (1) is the name a noun describing what it renders? (2) does it include the MUI base it extends? (Skip if it has none, e.g. `HeroSection`, `PricingSubsection`, `PricingSectionIntro`.) (3) is the suffix the most specific one that fits? (4) does it avoid a generic prefix (`Base*`, `Custom*`, `Common*`, etc.)?

### 7.2 — Suffix vocabulary

`Card`, `Row`, `List`, `Table`, `Section`, `Subsection`, `Intro`, `Layout`, `Label`, `Sheet`, `Strip`, `Dialog`, `Drawer`, `Form`, `Field`, `Icon`, `Avatar`, `Chip`, `Tab`. Adding a new suffix requires a team decision.

This list mirrors the suffix table in [`docs/naming-conventions.md`](./naming-conventions.md#suffix-vocabulary), which gives each suffix's meaning and examples. `npm run check:verify` fails if the two lists differ, so keep the paragraph above a plain list of backticked suffixes.

### 7.3 — Casing rules

| Thing           | Convention                    |
| --------------- | ----------------------------- |
| Folder / file   | kebab-case                    |
| React component | PascalCase                    |
| Props interface | PascalCase + `Props` suffix   |
| Hook            | camelCase starting with `use` |
| Constant        | SCREAMING_SNAKE_CASE          |

### 7.4 — Hook naming

Files: `use-<name>.ts`. Exported function: `use<Name>`.

### 7.5 — Element-first handler naming

A function assigned directly to a JSX prop is named `<Element><Event>` — the element it's bound to, then the prop name with `on` dropped. A function shared by more than one call site keeps a plain, non-element-prefixed name; each call site gets its own thin, element-first wrapper. Documented exception: a callback with no single bound JSX element (e.g. a global `document`/`window` event listener) is named action-first instead, with a one-line comment marking it as the deliberate exception. Full rationale and worked examples: [`docs/naming-conventions.md`](./naming-conventions.md#element-first-handler-naming).

### 7.6 — Inputs prop-bag naming

A prop-bag type holding everything a row or item needs, computed once by its parent, is named `<Component>Inputs` — never `Ctx` or `Context`. Its prop is `inputs`; every local variable holding one is the exact camelCase of its type name, never shortened. When the same concept crosses several component layers, use the same field/variable name at every layer instead of relabeling per hop (the "measure-chain" rule). Full rationale and worked examples: [`docs/naming-conventions.md`](./naming-conventions.md#inputs-prop-bag-naming).

---

## 8. Documentation Strategy

### 8.1 — Three tiers

| Tier                | Location               | Audience                       |
| ------------------- | ---------------------- | ------------------------------ |
| JSDoc               | Source `.tsx` / `.ts`  | IntelliSense, API consumers    |
| Story JSDoc         | `.stories.tsx`         | Storybook, designers, QA       |
| Docusaurus / README | `docs/` or `README.md` | Onboarding, external consumers |

Tiers do not duplicate each other. If information belongs in Tier 1, it is not copy-pasted into Tier 3.

### 8.2 — Zero-personal-data rule

Stories, tests, JSDoc `@example` blocks, and all docs must NEVER contain real names of people, clients, or employers; real email addresses, phone numbers, or financial values tied to a real entity. Use generic placeholders: `Jane Doe`, `Acme Corp`, `user-001`, `hello@example.com`.

Violations found in PR review are blocking — same severity as a security finding.

**Exception — repo owner's own already-public professional content.** A story or fixture may use the repo owner's own real name, photos, and real former-employer/client names _only_ when that exact content is already published by the repo owner on their own public site (e.g. a portfolio). This is re-presenting information the repo owner has already chosen to disclose publicly, not introducing a new leak. It does not extend to any other real person's name, a third party's private data, or content that has not already been made public elsewhere by the repo owner. Cite the public source (e.g. the live page the content was transcribed from) in the PR description when invoking this exception.

### 8.3 — Storybook conventions

Every component must have at least a `Default` story (minimal required props) and one story per significant variant. Story names use PascalCase and do not repeat the component name (`WithTrend` not `MetricCardWithTrend`).

**Story `title` must mirror the `src/components/` folder path exactly.** This is enforced
by `scripts/check-story-titles.js` (when present). If the script is absent, enforce manually:

```
src/components/material/surfaces/card/metric/  →  'Material/Surfaces/Cards/Metric'
src/components/chart/radial-progress/          →  'Chart/Radial Progress'
src/components/motion/floating-side-nav/       →  'Motion/Floating Side Nav'
src/components/section/hero/                   →  'Section/Hero'
```

Rule: **folder path = story title**. If they ever disagree, fix the story title — never the
folder path. A model that agreed to a different title in conversation is wrong; the folder is
the source of truth. This rule was established after an incident in PR #53 where a convention
agreed in conversation was never written into the config file, causing silent drift when a
different model was used in the next session.

### 8.4 — Demo and fixture content extraction

Component and story demo/fixture content — text copy, structured sample data — must be
imported from a dedicated data module, not written as a large literal block directly inside a
component or `.stories.tsx` file.

**Fine inline:** a single label, a short placeholder string, a one-line default
(`label: 'Revenue'`, `title: 'Metric Card'`).

**Must move to a data module:** multiple paragraphs of body copy, a multi-item array of rich
content (cards, list items, testimonials), or any other block of demo content that reads as
real sample data rather than a trivial default.

Follow the house convention already established for content-heavy consuming apps: a small,
colocated data layer of factory functions and types — no JSX-as-logic, no runtime validation
needed — that the presentation component or story imports from:

```
metric-card/
  metric-card.tsx
  metric-card.stories.tsx
  __fixtures__/
    metric-card.fixtures.ts   ← createMetricCardDemoData(), types
```

A hardcoded content block is invisible to a reviewer scanning component logic, forces a
content edit to touch component/story source, and breaks the separation this barrel already
enforces everywhere else (§5.4 types, §6.1 props, §8.1 tiered docs). This rule was added after
an internal review found a large block of literal marketing copy shipped inside a story file,
undetected until the PR needed reopening.

---

## 9. Accessibility

### 9.1 — Target

WCAG 2.2 Level AA. Accessibility gaps found in PR review are always treated as valid (blocking). No counter-argument overrides this.

### 9.2 — Keyboard-first

Every interactive element must be reachable and activatable by keyboard. Focus rings must be visible — do not suppress `outline` without a replacement.

### 9.3 — ARIA semantics

Prefer semantic HTML over `<div role="...">`. Required patterns: icon-only buttons have `aria-label`; loading states use `aria-busy` + `aria-live`; error messages use `aria-describedby`; toggle buttons use `aria-pressed`.

### 9.4 — Decorative vs informative icons

Decorative icons: `aria-hidden="true"`. Icons inside labelled buttons: `aria-hidden="true"` on the icon (the button carries the label). Icon-only buttons: `aria-label` on the `<button>`.

### 9.5 — Visibility toggle rule

Show/hide password buttons must use `aria-label` that reflects current state and `aria-pressed`. Focus must not move on toggle.

### 9.6 — Motion

Respect `prefers-reduced-motion`. Wrap animations in the appropriate media query or hook.

---

## 10. Testing

### 10.1 — Stack

Vitest + jsdom. Test files co-located in the component folder (`<name>.test.ts`). Style tests in a separate file (`<name>.styles.test.ts`).

### 10.2 — Patterns

Use `React.createElement` + `renderToStaticMarkup` for pure rendering checks. Use `@testing-library/react` + `userEvent` for interaction tests. Import from the barrel, not from internal files.

### 10.3 — Coverage

Minimum 80% line coverage per file. Exclusions: `*.stories.tsx`, `*.const.ts`, `index.ts`, `*.defaults.tsx`.

### 10.4 — Required test cases

Every component must test: smoke render, required props output, each optional variant, `...other` passthrough, `ref` forwarding (if `forwardRef` is used).

### 10.5 — Zero-personal-data in tests

Same rule as §8.2 — no real names, emails, or client data in test files.

### 10.6 — No internal mocks

Mock at module boundaries only. Never mock a function that lives in the same package.

---

## 11. Definition of Done

### Code

- [ ] Quality gate fully green (`npm run check:verify`)
- [ ] No commented-out code, `console.log`, `TODO`, or `FIXME`
- [ ] Component structure rules satisfied
- [ ] Component API contract satisfied (sx array-safety, `...other`, no bare `<Box>`, etc.)
- [ ] No hardcoded colours
- [ ] No `dangerouslySetInnerHTML` (§6.11)
- [ ] Input components: URL props validated, client-side validation not used as security boundary (§6.12)
- [ ] No new undisclosed dependencies
- [ ] No secrets in committed files
- [ ] No personal data in stories, tests, or docs

### PR

- [ ] Title: `<type>(<scope>): <desc>` ≤ 72 chars
- [ ] Description: What / Why / Type / Checklist / Notes filled
- [ ] All review threads responded to
- [ ] Valid fixes in one batch commit with follow-up replies (SHA)
- [ ] No threads resolved by AI

### Docs & security

- [ ] Public-facing changes reflected in `docs/`
- [ ] No banned identifiers or private refs
- [ ] Security and accessibility comments addressed
- [ ] JSDoc updated for any changed public API

---

## 12. Sensitive File Encryption

### At-rest encryption — private repos with personal data

A private GitHub repository is not sufficient protection for personal or legally sensitive
documents. Repository privacy can be changed, access tokens can be leaked, and private
repos can become public by accident. Sensitive documents must be encrypted at rest so they
appear as unreadable blobs on GitHub even if the repo is ever exposed.

**Rule — non-negotiable:**

> Before advising that "private repo status is sufficient" for any sensitive file path,
> verify the path is covered by at-rest encryption in the repository's configuration.
> If it is not listed, it is **not encrypted** — do not assume it is.

**Scope:** This rule applies to any private repository that contains personal names,
legal case data, career intelligence, medical information, financial data, or any
content that would cause harm if made public.

**Implementation details** (which tool, which paths, key storage) are project-specific
and belong in the private extension — not here.

---

## 13. Private Extension

For sensitive rules (banned identifiers, private refs, internal project codes), also load:

> `LittleBranches/oss-quality-standards-private` — `AGENTS.md`

Raw URL:
`https://raw.githubusercontent.com/LittleBranches/oss-quality-standards-private/main/AGENTS.md`

If working in any public LittleBranches repository, load **both** barrels before reviewing.

---

## 14. Script Authoring

Applies to every script shipped in a repository — build helpers, git automation, CI glue, and
scripts backing an agent skill.

### 14.1 — Choose the language before writing a line

**Step 1 — may this be shell?** Only if **all six** of these are true:

- It is under 100 lines.
- It runs top to bottom, with no branching nested deeper than one level.
- The only data it handles is text and flat lists — no maps, objects or nested structures.
- It calls other command-line tools and contains no logic of its own.
- It never has to run on Windows.
- Its output is read by a person, not by another program.

If even one is false, shell is out. Do not squeeze lines together to get under 100.

**Step 2 — shell is out, so the repository chooses the language.** Not the author's preference. Write
the script in the language the repository already builds in, using the entry points it already has: a
Node/TypeScript repository writes `scripts/<name>.ts` behind an `npm run` script. Use **Python** only
when the repository has no toolchain of its own, or the script must run on its own outside any
project.

### 14.2 — Never inline a script in Markdown

Multi-line script code, in any language, belongs in `scripts/<name>.<ext>`. It is never pasted into a
`SKILL.md`, a `README.md` or any other document. The document calls the script, and documents its
arguments, its output and its exit codes.

- Never write a long command chained together with `&&` and continued with trailing backslashes. When
  one step fails there is no line number to look at, and every step after it is skipped silently.
- Never put the same logic in two code blocks in one document. If two sections need it, it is one
  script that takes arguments.
- A single command may stay in the document. Commands that check out, merge, push, publish or delete
  **should** stay in the document, so that a person approves each one instead of running a batch
  nobody has read.

### 14.3 — Minimums for every script

- A comment at the top stating what the script does, how to run it, and what each exit code means.
- `--help` works, and prints the usage.
- Errors and progress messages go to **stderr**. The actual result goes to **stdout**, so that the
  output can be piped into something else.
- The script exits `0` only on success. Every other exit code is documented.
- Never build a command by joining strings together and then running it. No `eval`, no `shell=True`,
  no `exec` on an interpolated string. This is the command-injection rule.

Each language must also pass its own linter, and that linter is the gate:

| Language   | Linter gate                                 | The reviewer also checks                                                      |
| ---------- | ------------------------------------------- | ----------------------------------------------------------------------------- |
| Shell      | **`shellcheck`, zero warnings**             | the shebang is `#!/usr/bin/env bash`, and the script sets `set -euo pipefail` |
| TypeScript | **the repository's own lint and typecheck** | it is reachable through an `npm run` entry point, and exports no `any`        |
| Python     | **`ruff`**                                  | standard library only, unless a dependency is justified                       |

The remaining per-language conventions are style rules that these linters largely enforce on their
own. They live in `docs/script-authoring.md` §3–§5 rather than here.

### 14.4 — Verification means running it, not reading it

Test what happens when things go wrong — missing input, empty input, an item that fails part-way
through a loop — and not only the case where everything works.

Check the exit code deliberately. A script that prints an error message and still exits `0` reports
success to CI, which then goes green on a broken run. The printed output alone will not reveal this.

State in the PR what you ran and what it produced.

> **Provenance.** Step 1 and the shell conventions come from the
> [Google Shell Style Guide](https://google.github.io/styleguide/shellguide.html). **Step 2 and the
> TypeScript conventions are LittleBranches house rules with no external source** — they are our
> judgement, not received practice. See `docs/roadmap.md` Phase E on citing rules.

Rationale, per-language detail and worked examples: `docs/script-authoring.md`

---

## 15. Component Refactor Conventions

Framework-agnostic — applies when bringing an already-structured, multi-file component tree up to this repo's quality bar without changing its behaviour, regardless of stack. Use these conventions once a component's folders, types, styles, and tests already exist (§5) but a review has surfaced untested cascading logic, a batched refactor pass with no verification checkpoints, or hardcoded demo/fixture data.

### 15.1 — Decomposing cascading state-sync logic

When a state update cascades — a child toggle that may also flip its parent's state, which may itself cascade further — do not leave that cascade written inline inside the callback. Split it into named, single-purpose functions, one per cascade direction, shared across every caller that needs it, each backed by pure, independently unit-tested derivation functions with no framework dependency. Signals this applies: more than one level of "if this changed, maybe update the parent too" nested in a callback, an inline `.every(...)`-style sibling-done check duplicated at more than one call site, or a single-letter/generic key variable inside that logic. Full rationale and a worked example: [`docs/component-refactor-conventions.md`](./component-refactor-conventions.md#decomposing-cascading-state-sync-logic).

### 15.2 — Sequencing one group at a time

Apply these conventions to one tightly-coupled component/file group at a time — not batched across a whole tree in one shot. A group is a component and its own sub-component folder(s) only ever consumed together. Run the project's full quality gate after each step and keep it green before moving to the next; this sequencing rule layers on top of, not instead of, whatever step-ordering a project's own structural-cleanup doc already specifies for work _within_ one component. Full rationale: [`docs/component-refactor-conventions.md`](./component-refactor-conventions.md#sequencing-one-group-at-a-time).

### 15.3 — Extracting demo and fixture data to a dedicated module

A component's demo or fixture data — Storybook, preview, or whatever a project's equivalent is — lives in a dedicated factory-function module, never hardcoded inline in the story or demo file; this is the same principle as §8.4, applied here as a signal to look for during a refactor pass over an existing component.

**Detection method — sibling comparison:** compare the target component against every sibling of similar shape (same layer, same category, same role in a family of related components). If every sibling sources the same _kind_ of content from a dedicated module and the target hardcodes that same kind inline instead, that inconsistency is the signal to extract — regardless of content shape. This applies equally to a single hardcoded heading or caption string as it does to a large list of demo content; a one-line string is not exempt from this signal just because it isn't list-shaped. This refines, not contradicts, §8.4's "a single label is fine inline" default: that default is for a label with no established pattern among siblings — once every sibling of the same shape already sources that kind of content from a dedicated module, consistency with the siblings takes priority over the size-based default for this component. Full rationale and a labeled example of one implementation of this pattern: [`docs/component-refactor-conventions.md`](./component-refactor-conventions.md#extracting-demo-and-fixture-data-to-a-dedicated-module).

Full guide: `docs/component-refactor-conventions.md`

---

## 16. Component Configuration Conventions

Applies to any inline configuration literal — a value that shapes how a rendered element behaves or is laid out, not what content it shows — left directly in JSX instead of extracted to a named, explicitly-typed constant in the component's own configuration files. Covers three shapes: Grid/layout literals (→ `<name>.const.ts`), motion `variants`/`animate`/`transition` objects (→ `<name>.animations.ts`) and `style` objects (→ `<name>.styles.ts`), and single scalar/enum-token prop values (→ `<name>.const.ts`). This is a distinct topic from §15's decomposition/sequencing/data-sourcing focus, and from §8.4/§15.3's content-sourcing rules — content (copy, images, hrefs, lists of real data) is a different axis from configuration (how a rendered element is set up).

### 16.1 — Grid and layout literal extraction

An inline layout-shaping literal — a responsive breakpoint object, a spacing value — passed directly to a layout prop (`size`, `rowSpacing`, `columnSpacing`, `spacing`, or similar) must be extracted to a named constant in the component's own `<name>.const.ts`. Full guide + example: [`docs/component-configuration-conventions.md`](./component-configuration-conventions.md#grid-and-layout-literal-extraction).

### 16.2 — Motion configuration extraction

A `variants` object on a `motion.*` element is always a named export, regardless of key count. An `animate` or `transition` object may keep a single trivially-obvious key inline, but two or more keys must be extracted the same way. A `style` object on a `motion.*` element has zero tolerance for inline literals, regardless of property count: a static `style` object is a module-level constant; a `MotionValue`-based `style` object is a factory function that accepts the `MotionValue` argument(s) and returns the style object, called from JSX. Full guide + examples: [`docs/component-configuration-conventions.md`](./component-configuration-conventions.md#motion-configuration-extraction).

### 16.3 — Single scalar and enum-token prop extraction

A single hardcoded scalar or enum-token value handed straight to a prop (e.g. `titleComponent="h3"`) is the same shape of violation as the multi-value cases above, just smaller, and gets the same extraction treatment. This does not apply to `children` or any other content prop already governed by §8.4/§15.3. Full guide + example: [`docs/component-configuration-conventions.md`](./component-configuration-conventions.md#single-scalar-and-enum-token-prop-extraction).

**Shared requirement across all three:** every extracted constant must carry an explicit type annotation naming the exact prop type it configures — never bare inference, even when the right-hand side is a call whose own return type already happens to match. Full rationale: [`docs/component-configuration-conventions.md`](./component-configuration-conventions.md#the-shared-explicit-typing-requirement).

Full guide: `docs/component-configuration-conventions.md`

---

## §T — TypeScript Type Ownership

Framework-agnostic — applies to all LittleBranches TypeScript projects.

### T.1 — Companion types file

Every TypeScript module that declares types owns them in a companion `<module>.types.ts` file in the same directory. For component projects, types live in `types.ts` alongside the component.

### T.2 — Promotion rule

When a type is imported by a second module, move it to the nearest shared `types.ts` one level up. Promote on actual reuse — never speculatively.

### T.3 — Entry points define no types

CLI entry-point files import types; they never declare them.

### T.4 — Enums follow T.1–T.3

Same ownership and promotion rules as interfaces and type aliases.

Full guide: `docs/typescript-conventions.md`

---

_LittleBranches · MIT License_

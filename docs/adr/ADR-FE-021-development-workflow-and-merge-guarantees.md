# ADR-FE-021 — Development Workflow and Guarantees Before Merge

**Status:** Proposed

## Context

Several squads contribute to the same client. The workflow already exists
(`docs/GIT_RULES.md`): branches from `dev`, merge commits, protected branches,
Conventional Commits, husky hooks, ESLint, Prettier, `vue-tsc`, Vitest and a
sharded Cypress suite in CI. No ADR explained why it is built this way, or
which parts only help the developer and which cannot be bypassed.

Two weaknesses were visible. A pull request could be pushed with failing unit
tests that the developer never ran, and the commit message check, which exists
only as a local hook, can be skipped (`--no-verify`) and is not repeated in CI.

## Decision

The workflow has two kinds of control, kept apart on purpose.

**Feedback controls (local, bypassable, fast).** They exist to save the
developer a round trip. They are not guarantees.

| Stage        | Control                                                                                 |
| ------------ | --------------------------------------------------------------------------------------- |
| Editor       | TypeScript strict, ESLint, Prettier                                                     |
| `pre-commit` | `lint-staged`: ESLint `--fix` on staged scripts and Vue files, Prettier on staged files |
| `commit-msg` | Conventional Commit format and header length, in plain `sh`                             |
| `pre-push`   | `npm run test:unit` (new): the unit tests run before code leaves the machine            |

**Guarantees (CI and repository settings, not bypassable by the developer).**

| Gate                       | What it enforces                                                                                                       |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| CI `quality` job           | `npm run lint`, `npm run typecheck`, `npm run test:unit`                                                               |
| CI end-to-end jobs         | The sharded Cypress suite on the real backend stack                                                                    |
| Security workflow          | Trivy blocks CRITICAL findings; `zizmor` audits the workflows (ADR-FE-022)                                             |
| Protected `dev` and `main` | Pull requests only, merge commits only (`docs/GIT_RULES.md`)                                                           |
| Review                     | Every change goes through a pull request; the number of required approvals is a repository setting not documented here |

The `pre-push` hook runs only the unit tests, which take well under a minute.
It does not run lint or Cypress: lint is already run on commit, and Cypress
needs the whole stack.

Hooks are installed by `npm install` (husky `prepare` script). They can be
skipped with `--no-verify`; that is acceptable because the same checks run in
CI and a skipped hook only moves the failure to the pull request.

## Consequences

- A push with failing unit tests is stopped locally, so fewer pull requests
  fail on a test the author could have caught.
- The hook adds the duration of the unit tests to each push. A developer who
  pushes work in progress can skip it knowingly; CI remains the gate.
- Be explicit about what is not guaranteed today: CI does not check commit
  messages (the hook can be skipped), and whether the CI jobs are **required**
  status checks of the branch ruleset is a repository setting to confirm.
  Until they are required, a failing pull request could in principle be merged.
- `docs/GIT_RULES.md` and `.github/workflows/ci.yml` disagree: the document
  lists required checks (`Lint / oxlint`, `Commitlint`, `Lighthouse`,
  `SonarQube Cloud scan`) that the workflow in this repository does not define,
  and the pre-commit hook runs ESLint, not oxlint. The workflow and the
  hooks are what actually run; the document must be reconciled with them.

## Alternatives Considered

- Run the whole test suite, Cypress included, on `pre-push`: rejected, it needs
  Docker and the backend stack and would take minutes.
- Run lint and typecheck on `pre-push` too: rejected for now; typecheck is
  slow and CI reports it with the same result.
- No local hooks, CI only: rejected, feedback arrives minutes later and a
  failing pull request wastes a runner.
- Make hooks mandatory by committing `core.hooksPath` with no escape: a
  developer can always bypass local hooks, so only CI can be a guarantee.
- Commitlint with a config file: kept out for now, the plain `sh` check has no
  dependency.

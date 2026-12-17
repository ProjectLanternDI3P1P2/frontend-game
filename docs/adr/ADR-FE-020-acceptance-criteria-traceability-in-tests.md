# ADR-FE-020 — Traceability Between Acceptance Criteria and Tests

**Status:** Proposed

## Context

ADR-FE-012 chose Vitest for rules and Cypress for browser journeys, but it did
not say how a test relates to the user story it protects. The suite already
had a good example: `HeroAppearanceAcceptanceTest.spec.ts` names the story
(`US-DUNGEON-13`) and each criterion (`CA1`…`CA4`). The Cypress specs, by
contrast, were named after screens, so nobody could answer "which test protects
criterion 3 of US-PLAYER-07?" or "which criterion has no test?".

A passing suite proves little if the tests are not tied to what was promised.
Test volume and coverage percentage are not evidence of that (ADR-FE-012).

## Decision

1. Every acceptance test carries the identifier of the story and of the
   criterion it proves, in this form:
   - Cypress: `it("US-PLAYER-07 / CA1 — rejects a hero name that is too short")`.
   - Vitest acceptance specs: `describe("US-DUNGEON-13")` containing
     `describe("CA1 — …")`, as already done.
2. A test that serves no story (route protection, the test harness, a
   cross-cutting accessibility check) is prefixed `NO-US / <topic>`. The prefix
   keeps the gap visible instead of hiding it.
3. `docs/e2e/tracabilite-us-ca.md` is the traceability table: one row per
   criterion, with its level (Cypress, Vitest), the test and the status
   (covered, partly covered, not covered). A pull request that adds, renames or
   removes an acceptance test updates the table.
4. The level of each test is chosen from the criterion: a browser journey for
   a criterion about what the player sees across screens (Cypress); a rule, a
   transformation or an error mapping for a criterion about logic (Vitest).
5. Each row says what the tests prove and what they do not (for instance, the
   Cypress hero-creation test proves the form works against the real Player
   service, not every validation rule).
6. SonarCloud is **optional** and not part of this decision: it would add
   coverage and quality-gate reporting, but no Sonar step exists in this
   repository's workflows (`docs/GIT_RULES.md` mentions one that is not
   defined here), it needs an organisation account and a token, and coverage
   is not traceability.

## Consequences

- The question "is criterion X protected?" has a one-line answer, and missing
  coverage is listed rather than discovered in review.
- The identifiers in the table follow the backlog. The criterion numbers used
  today for the Player stories are derived from `docs/player-us-implementation-plan.md`
  and must be aligned with the backlog's own numbering by the squad.
- Tests are slightly more verbose to name; the cost is small.
- Several existing specs have no story identifier in the repository
  (`NO-US`); the table makes them a to-do for the product owner.

## Alternatives Considered

- Gherkin or a BDD runner (Cucumber): rejected, it adds a tool and a
  translation layer for a team already writing readable Cypress tests.
- Tags only (`@US-PLAYER-07`) with a plugin: rejected for now; the title
  convention needs no dependency and is visible in every runner and report.
- Coverage percentage as the quality gate: rejected, it says which lines ran,
  not which promise is kept.
- Linking tests to criteria in the backlog tool only: rejected, the link would
  live outside the repository and drift from the code.

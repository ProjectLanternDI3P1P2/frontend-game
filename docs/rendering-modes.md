# Rendering modes — game client

ADR-FE-003 requires that **every non-default route documents its rendering mode,
the reason for it, and the evidence that validates it.** This file is that
register. Routes without a rule use Nuxt’s default rendering mode.

The modes themselves are declared in `nuxt.config.ts` under `routeRules`; this
file explains them. If the two disagree, the code is the bug.

## The policy

**Game routes are client-rendered.** The browser initializes the Keycloak
session and then loads the interactive game state (ADR-FE-004).

**SSR is the exception**, and it has to be argued. The question is never "would
SSR be nicer here?" but "what changes between two requests that a build cannot
know?".

## The two allowed SSR shapes

| Shape                   | Declaration                                       | When                                                                                                                                               |
| ----------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fresh-enough, indexable | `{ ssr: true, prerender: false, swr: <seconds> }` | The data changes while deployed, but a short shared cache window is acceptable. The window is what stops a traffic spike becoming a Gateway spike. |
| Never cached            | `{ ssr: true, prerender: false, cache: false }`   | A cached answer would be **wrong**, not merely stale — live availability, incident status.                                                         |

An SSR route without a stated caching strategy is not acceptable: ADR-FE-003
makes the caching strategy part of the decision, not an afterthought.

## Register of non-default routes

`/demo` and its child routes intentionally follow the static default: their
component examples contain no request-specific data and remain usable when the

| Route                     | Mode | Reason                                                                               | Validation                                                     |
| ------------------------- | ---- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| `/`, `/auth`, `/home`     | CSR  | Keycloak restores the browser session before navigating to the requested game route. | Game shell and authentication tests.                           |
| `/players`, `/players/**` | CSR  | The browser session authorizes hero and lobby actions.                               | Player tests and the player route rules in `nuxt.config.ts`.   |
| `/dungeon/**`             | CSR  | The authenticated dungeon explorer reads interactive game state.                     | Dungeon tests and the dungeon route rules in `nuxt.config.ts`. |
| `/demo`, `/demo/**`       | CSR  | Component demonstrations load the game's client plugins and runtime configuration.   | Demo route rules in `nuxt.config.ts`.                          |

## Adding a route

1. Decide the mode based on the route’s session and data requirements.
2. Declare it in `nuxt.config.ts` → `routeRules` (only if it is not the
   default).
3. Document the route, its rendering mode, the reason, and how to verify it.
4. Add the assertion that proves it. For a static route, a `cy.request()` that
   finds the content in the raw HTML body is enough, and it fails loudly the day
   someone flips the route towards CSR.

Route ownership includes the rendering mode: the squad that owns the feature
owns this row (ADR-FE-003, ADR-FE-009).

# ADR-FE-018 — Data Freshness per Resource

**Status:** Proposed

## Context

ADR-FE-008 says the backend is the source of truth and that each shared
resource must define refresh, invalidation and stale-data behaviour. That
definition was scattered in composables. This ADR lists, for every resource the
game client reads, whether it is cached, for how long, what invalidates it and
why. It describes what the code does today.

There is no global HTTP cache and no store library: freshness is decided by the
screen or composable that owns the data. The only browser-level cache directive
in use is `cache: "no-store"` on the marketplace listing.

## Decision

| Resource                             | Source                                                      | Cached?                                           | Lifetime                         | Invalidated or refreshed by                                                                                                    | Why                                                                                                                     |
| ------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Hero list                            | Player `GET player/me/heroes`                               | Shared by every view in `useHeroes`.              | One visited page.                | Read once per page, by whichever view asks first; read again after select, deselect and rename; emptied when the session ends. | The header and the page must show the same selection. The session state changes often, so a page change reads it again. |
| Hero sheet, hero classes             | Player `GET`                                                | No.                                               | The page's lifetime.             | Re-read on mount and after a hero action (`refreshHero`).                                                                      | Attributes can change on the server; classes are tiny.                                                                  |
| Active session state                 | Player hub `SessionStateChanged` push, `GetSessionSnapshot` | Last pushed snapshot in the lobby page.           | Until the next push.             | Server push; full re-read after a refused or failed command.                                                                   | The server decides transitions; a push is fresher than any poll.                                                        |
| Dungeon run                          | Dungeon hub snapshot after every accepted change            | Last snapshot in the explorer.                    | Until the next push.             | Server push (`DungeonStateChanged`); resync after a refused move.                                                              | The server is the authority on position and state.                                                                      |
| Dungeon floor map                    | Dungeon `GET` by seed and floor                             | **Yes**, in memory, one promise per `seed#floor`. | The page session. Never expires. | Dropped only if its load fails.                                                                                                | A floor is deterministic for a seed: it cannot change, and decoding and rendering it is costly.                         |
| Combat state                         | Combat hub `CombatStateChanged` push, `fetchFight`          | Last fight state in `useCombat`.                  | Until the next push.             | Server push; `fetchFight` re-read when the screen opens and after an uncertain command.                                        | Turn-based state owned by Combat.                                                                                       |
| Hero inventory                       | Reward `GET`                                                | **No client cache.**                              | Until the next action.           | Re-read after every action, successful or uncertain; marked stale if a silent refresh fails.                                   | Money-like data: showing a quantity that is no longer true causes wrong commands.                                       |
| Marketplace listings                 | Reward `GET`, `cache: "no-store"`                           | No. Cleared when the dialog closes.               | The dialog's open time.          | Re-read each time the dialog opens.                                                                                            | Listings are bought and sold by other players.                                                                          |
| Run rewards summary                  | Reward `GET` by run                                         | No.                                               | The page's lifetime.             | Re-read when the run id changes.                                                                                               | Computed once per run and read once; no benefit in keeping it.                                                          |
| Keycloak tokens                      | Keycloak                                                    | `sessionStorage` (ADR-FE-022).                    | Access token lifetime.           | Refreshed on expiry, cleared on logout or failed refresh.                                                                      | Survives a page reload within the tab.                                                                                  |
| Audio and reduced-motion preferences | Local                                                       | `localStorage`.                                   | Until the user changes them.     | The user.                                                                                                                      | Non-sensitive preference (ADR-FE-008).                                                                                  |

Rules that follow:

1. Business data is never persisted in the browser (ADR-FE-008). Only tokens
   and non-sensitive preferences are.
2. A resource a user can act on (inventory, listings, hero state) is re-read
   after the action. Only an accepted hero selection is shown before that read: its
   result is fully known.
3. A resource that only the server pushes (session, run, combat) is not polled.
4. A deterministic resource keyed by an immutable input (a floor by seed) may
   be cached for the life of the page.
5. A failed refresh keeps the previous data on screen, flagged stale, and
   disables commands built on it until a refresh succeeds.

### The path of one piece of data: the selected hero

```mermaid
sequenceDiagram
    actor Player
    participant Home as Home page
    participant Heroes as useHeroes (one list per tab)
    participant Header as Site header
    participant API as Player service (source of truth)

    Header->>Heroes: load()
    Home->>Heroes: load()
    Heroes->>API: GET me/heroes (one request)
    API-->>Heroes: heroes
    Heroes-->>Header: same list
    Heroes-->>Home: same list
    Player->>Home: chooses Lyra
    Home->>Heroes: select(Lyra)
    Heroes->>API: PUT me/heroes/Lyra/selection
    API-->>Heroes: 204
    Heroes-->>Header: Lyra selected
    Heroes-->>Home: Lyra selected
    Heroes->>API: GET me/heroes (confirms)
```

- **Refused selection:** the list does not change and the page shows the error.
- **Failed confirmation:** the accepted selection stays, the next page reads again.
- **Late answer:** an answer overtaken by a newer read never replaces the list.

## Consequences

- Every resource has a documented owner and a reason; a new resource must add
  a row here.
- Without a request cache, navigating back to a list triggers a new request. We
  accept it because the lists are small and the data is volatile.
- The floor cache is unbounded: a long session visiting many floors keeps them
  all. A dungeon has four floors, so the bound is small.
- Freshness is measured, not assumed: ADR-FE-019 tracks how often a refresh
  falls back to stale data.

## Alternatives Considered

- A global request cache with stale-while-revalidate: rejected for now. It
  would speed up repeated navigation but needs an invalidation rule for every
  command, and the volatile resources above would use a zero lifetime anyway.
- Polling the session and the run: rejected, the hubs already push changes.
- Persisting the hero list for instant display: rejected, it makes a browser
  copy look authoritative (ADR-FE-008).
- One shared store for all server data: rejected in ADR-FE-008; it couples
  unrelated screens.

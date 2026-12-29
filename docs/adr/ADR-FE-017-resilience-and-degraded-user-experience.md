# ADR-FE-017 — Resilience and Degraded User Experience

**Status:** Proposed

## Context

The game client depends on the API Gateway (HTTP) and on SignalR hubs (Player,
Dungeon, Combat). Any of them can be slow, unreachable or answer 5xx while the
player is in the middle of a journey. A player who sees a blank screen, a
frozen button or a wrong success message loses trust and may repeat a command
whose first attempt was in fact applied.

Before this ADR the behaviour existed screen by screen (the inventory keeps a
`stale` flag, the run rewards screen maps 401/403/404/503) but there was no
shared rule, no automatic retry and no timeout: a request to a dead Gateway
could wait for the browser's own limit.

## Decision

### What the user sees

| Situation                                                     | What the user sees                                                                                                                                                                                                 | Where it is implemented                                                         |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Slow answer (no result yet)                                   | The control that started it is disabled and a loading state is shown; the screen never blocks other navigation.                                                                                                    | `pendingItemId`, `creating`, `starting` flags; `AbortController` on every load. |
| Transient failure on a read                                   | Nothing, if a retry succeeds (see below). Otherwise an explicit error state with a way to retry.                                                                                                                   | Gateway retry, then the screen's `ERROR` state.                                 |
| Transient failure on a command                                | An explicit "could not confirm the result" message. The screen re-reads the authoritative state and never claims success or failure it does not know (ADR-FE-008).                                                 | `GatewayError.isOutcomeUncertain`, `describeActionError`.                       |
| Backend down (status 0 or 5xx after retries)                  | An error state in the screen's own wording. Already loaded data stays visible and flagged stale when a silent refresh fails; commands on stale data are disabled until a successful refresh.                       | `useHeroInventory` (`stale`).                                                   |
| Expired session (401)                                         | One silent token refresh and one replay of the request. If the refresh fails, the session is cleared and the player is sent to `/auth`, the validated destination kept in the current tab until sign-in completes. | `onUnauthorized` in `useGateway`.                                               |
| Refusal that retrying cannot change (400, 403, 404, 409, 422) | The business message from the service, no retry. A 409 `COMMAND_CONFLICT` offers to resume the active session.                                                                                                     | `useActiveSessionResume`.                                                       |
| Double submission                                             | The second click is ignored while the first is pending, and the command carries an idempotency key reused for the same intent.                                                                                     | `createIdempotencyKey`, one pending action at a time.                           |
| Browser offline                                               | A "Connection lost" notice on every screen until the network is back. It only knows about the browser's own network, not about the Gateway.                                                  | `UiConnectionNotice`.                                                           |

### Automatic retry in the Gateway client

`app/shared/utils/gateway.ts` retries a failed attempt when **all** conditions hold:

1. The method is `GET`, or the request is explicitly marked `idempotent: true`.
2. The failure is transient: network error (status 0), attempt timeout (408
   `REQUEST_TIMEOUT`) or any 5xx.
3. Fewer than **3 attempts** have been made (the first one included).
4. The caller did not cancel the request.

Each attempt is bounded by a **10 s timeout**. The delay before attempt 2 is
about 250 ms and before attempt 3 about 500 ms, each multiplied by a random
factor between 0.5 and 1 so that many clients do not retry in lockstep. Every
retry is reported as a `gateway.retry` timing (cause only, ADR-FE-019).

A command is marked `idempotent` only when replaying it is safe by contract:
hero creation (idempotency key in the body), hero selection and deselection,
hero deletion (documented idempotent by Player) and item consumption
(idempotency key). Every other command is sent once.

An answer whose body is cut by the timeout or a lost connection is a failed
attempt too: it never reaches a screen as an empty success.

A SignalR connection step or command is bounded by **30 s**, longer than an HTTP
attempt because starting a run crosses several services.

SignalR commands are not retried by this mechanism: a hub command that fails
mid-flight stays an uncertain outcome that the screen resolves by re-reading
the session or run snapshot.

## Consequences

- A short Gateway restart or a lost packet on a read is invisible to the player.
- A replayed command cannot create a second hero or consume an item twice,
  because the same body and key are sent again.
- Worst case for a read on a dead backend: three 10 s attempts plus delays,
  about 31 s before the error state. This is the price of the retry; screens
  that need a faster failure can pass an `AbortSignal` or turn the retry off.
- Retries hide degradation from users, so they are counted and watched
  (ADR-FE-019).
- A caller's `AbortSignal` is now combined with the attempt timeout, so the
  signal passed to `fetch` is not the caller's own object.

## Alternatives Considered

- No automatic retry, a "Retry" button everywhere: rejected because most
  transient failures disappear within a second, and a button turns them into
  visible interruptions.
- Retry every method: rejected because replaying a non-idempotent command can
  apply it twice; the outcome of a first attempt that timed out is unknown.
- Retry on 4xx: rejected, the answer would be the same.
- Unlimited or long exponential retry: rejected, it keeps the player waiting
  on a backend that is down and amplifies load on a struggling service.
- A circuit breaker in the browser: rejected for now, each tab has its own
  state and the Gateway is the right place for load shedding.
- Retry inside each feature API module: rejected, it would be duplicated and
  inconsistent; one transport helper is the existing seam (ADR-FE-011).

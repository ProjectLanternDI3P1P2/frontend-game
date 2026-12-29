# ADR-FE-019 — Production KPIs, SLOs and Observability Dashboard

**Status:** Proposed

## Context

ADR-FE-013 decided that the browser reports errors and Core Web Vitals, and
`docs/container-logging.md` describes the log lines that reach Loki. That
tells us when something throws. It does not tell us when the frontend is
silently degraded: a retry that hides a failing Gateway, a button that no
longer starts a run, a journey that nobody completes. None of these raises a
browser error.

The Nitro route `/game/api/telemetry` accepts only allowlisted events, and the
platform collects the container's stdout in Loki. Lines have `service =
"frontend-game"`, `origin = "browser"` and a `properties` object.

## Decision

### Vocabulary

- **Metric**: a raw measurement (an LCP value, a retry count).
- **SLI**: a ratio of good events to valid events over a window.
- **SLO**: the target for an SLI.
- **KPI**: a business indicator read by the product, not an alerting
  threshold.

### Indicators

| Name                     | Type       | Computation (LogQL source)                                                                       | Scope                       | Window                  | Target                                                                | Decision if degraded                                                                                                    |
| ------------------------ | ---------- | ------------------------------------------------------------------------------------------------ | --------------------------- | ----------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Run start success        | SLI        | `journey.run-start` lines with `rating="started"` divided by all `journey.run-start` lines       | Browser, all versions       | 1 h, alert; 7 d, report | ≥ 98 %                                                                | Look for the Player or Dungeon incident, compare by `version` and roll back the release if it correlates with a deploy. |
| Run start duration       | Metric     | p75 of `value` on `journey.run-start` with `rating="started"`                                    | Browser                     | 1 h                     | ≤ 3 s                                                                 | Check Dungeon generation time before adding frontend work.                                                              |
| Gateway retry rate       | Diagnostic | Count of `gateway.retry` lines by `rating` (cause), per route                                    | Browser                     | 15 min                  | Not a target: a trend. A tripling over the previous week is an alert. | Backend degradation that users do not report because retries absorb it. Open an incident with the owning squad.         |
| LCP, INP, CLS            | SLI        | p75 of `value` by `name` on `eventType="web-vital"`                                              | Browser, mobile and desktop | 7 d                     | LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 (ADR-FE-014)                     | Find the route and version, then act on the bundle size or the screen.                                                  |
| Browser error rate       | SLI        | `eventType="browser-error"` lines per 1 000 page views, estimated as 4 × the web-vital LCP lines | Browser                     | 1 h                     | ≤ 1 per 1 000                                                         | Group by `version` and `name`; roll back if a new version appears.                                                      |
| Dungeon hero look served | KPI        | `dungeon.hero-appearance` with `rating="chosen"` divided by all                                  | Browser                     | 7 d                     | Trend                                                                 | A fall means players' chosen looks are not reaching the dungeon (a Player or Dungeon contract problem).                 |
| Server exceptions        | SLI        | `origin="server"` lines with `level="error"` or `"fatal"`                                        | Nitro                       | 15 min                  | 0                                                                     | Page the frontend owner: the Node process itself is failing.                                                            |

Sampling: web vitals are sampled (`sampleRate`), so their counts are shown as
ratios and percentiles, never as absolute volumes. Browser errors are not sampled:
a ratio that mixes both must first divide the vitals by `sampleRate` (0.25, hence 4 ×).

### Dashboard and alerts

A Grafana dashboard on Loki and its alert rules are versioned in
`deploy/grafana/`. They use only the fields documented above; no new
personal data is collected. Alerts have a severity, a runbook sentence in the
annotation and the version label, so a degradation can be tied to a release.

### New signals added by this ADR

`gateway.retry` (cause and delay of each automatic retry, ADR-FE-017) and
`journey.run-start` (outcome and duration of the lobby-to-dungeon journey).
Both go through the existing allowlist: names and outcomes come from closed
lists in `server/utils/telemetry-entry.ts`, never from free text.

### Lighthouse in CI

A CI job runs Lighthouse against the built client with
`lighthouse-budget.json`. It is a laboratory regression check only
(ADR-FE-014): it cannot measure INP and never replaces field data.

## Consequences

- A degradation hidden by a retry, or a journey no player completes, becomes
  visible and alertable without an error being thrown.
- The dashboard depends on the log shape: changing a field or a signal name
  requires updating `deploy/grafana/` in the same pull request.
- The dashboard and rules were written against the documented log format and
  have not been loaded into a live Grafana in this repository's CI; they must
  be imported and checked against real Loki data before alerts page anyone.
- Lighthouse on the client-rendered shell measures the shell, not a
  gameplay screen, because gameplay routes need a signed-in player.

## Alternatives Considered

- A commercial front-end monitoring service (Sentry, Datadog RUM): rejected,
  the platform already collects logs in Loki and sending browser data to a third
  party raises a privacy decision that ADR-FE-013 closed.
- Alerting on error count only: rejected, it misses degradation with no error.
- A Prometheus endpoint on the Node server: rejected, browser behaviour is not
  observable from the server and it would need a second pipeline.
- Real-user journey tracking of every click: rejected, it collects more than
  needed (ADR-FE-013 privacy rule). Two journey signals are enough to start.

# Grafana: frontend game

ADR-FE-019. Two files, both based on the log lines of `docs/container-logging.md`:

| File                           | What it is                                                                                                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend-game-dashboard.json` | Dashboard: run start success, hero look served, server exceptions, retries by cause, Web Vitals p75, run start duration and outcomes, browser errors by version and per 1 000 page views. |
| `frontend-game-alerts.yaml`    | Alert rules (file provisioning): run start success, retry surge, browser errors, LCP p75, server exceptions.                                                                              |

## Use

1. Import the dashboard (Dashboards, New, Import). Choose the Loki data source and set the
   `selector` variable to the stream labels of the `frontend-game` container.
2. Provision the alert rules. Replace `${LOKI_UID}` by the uid of the Loki data source and
   adjust the stream selector in each query.

## State

These files were written from the documented log shape. They have **not** been loaded into
a running Grafana from this repository, so check every query against real Loki data (field
names `properties_name`, `properties_rating`, `properties_value`, `properties_version`
come from Loki's `json` parser flattening the `properties` object) before alerts page anyone.

If a signal name or a field changes (`server/utils/telemetry-entry.ts`), change these files
in the same pull request.

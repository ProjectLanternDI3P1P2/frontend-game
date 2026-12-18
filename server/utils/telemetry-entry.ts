import { safeRoute } from "./application-log";

const VITAL_NAMES = new Set(["LCP", "INP", "CLS"]);
const ERROR_NAMES = new Set(["window.error", "unhandledrejection", "vue.errorHandler"]);
const RATINGS = new Set(["good", "needs-improvement", "poor"]);

/**
 * Business timings the client may report, each with the outcomes it may carry as `rating`.
 * Anything else is refused: names and ratings are logged as they are, so they must come
 * from a closed list, never from free text.
 */
const CUSTOM_TIMINGS: ReadonlyMap<
  string,
  { ratings: ReadonlySet<string>; maxMs: number }
> = new Map([
  [
    // Where the dungeon hero's look came from (`HeroAppearanceSource` in
    // app/features/dungeon/composables/useDungeonExplorer.ts) and how long it took.
    "dungeon.hero-appearance",
    {
      ratings: new Set([
        "chosen",
        "unrecognized",
        "player-default",
        "no-hero",
        "unavailable",
      ]),
      // The explorer gives up after 3 s; a little slack for a slow main thread.
      maxMs: 60_000,
    },
  ],
  [
    // ADR-FE-017 / ADR-FE-019: one line per automatic retry of the Gateway client, by
    // cause. `value` is the delay before the new attempt. A rising share of retries is
    // a degradation users do not report, because the retry hides it.
    "gateway.retry",
    { ratings: new Set(["network", "timeout", "server"]), maxMs: 10_000 },
  ],
  [
    // ADR-FE-019: the critical journey "lobby to dungeon". `value` is how long the start
    // took. Failures are errors the player saw; a fall of `started` with no rise of
    // `failed` points to a screen that no longer offers the journey.
    "journey.run-start",
    { ratings: new Set(["started", "failed"]), maxMs: 120_000 },
  ],
]);

export interface TelemetryLogEntry {
  level: "information" | "error";
  message: string;
  properties: Record<string, string | number>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeVersion(value: unknown): string | undefined {
  return typeof value === "string" && /^[a-zA-Z0-9._-]{1,32}$/.test(value)
    ? value
    : undefined;
}

function isBoundedNumber(value: unknown, max: number): value is number {
  return (
    typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max
  );
}

/**
 * The log line of one browser event, or undefined when the event is not one the platform
 * accepts. Only allowlisted names, ratings and bounded values are kept (ADR-FE-013).
 */
export function toTelemetryLogEntry(value: unknown): TelemetryLogEntry | undefined {
  if (!isRecord(value)) return undefined;
  const route = safeRoute(value.route);
  const version = safeVersion(value.version);
  if (!route || !version || typeof value.name !== "string") return undefined;

  if (value.type === "browser-error" && ERROR_NAMES.has(value.name)) {
    return {
      level: "error",
      message: "Browser error reported",
      properties: { eventType: "browser-error", name: value.name, route, version },
    };
  }
  if (
    value.type === "web-vital" &&
    VITAL_NAMES.has(value.name) &&
    isBoundedNumber(value.value, 1_000_000) &&
    typeof value.rating === "string" &&
    RATINGS.has(value.rating)
  ) {
    return {
      level: "information",
      message: "Web Vital measured",
      properties: {
        eventType: "web-vital",
        name: value.name,
        value: value.value,
        rating: value.rating,
        route,
        version,
      },
    };
  }
  const timing = CUSTOM_TIMINGS.get(value.name);
  if (
    value.type === "custom-timing" &&
    timing &&
    isBoundedNumber(value.value, timing.maxMs) &&
    typeof value.rating === "string" &&
    timing.ratings.has(value.rating)
  ) {
    return {
      level: "information",
      message: "Custom timing measured",
      properties: {
        eventType: "custom-timing",
        name: value.name,
        value: value.value,
        rating: value.rating,
        route,
        version,
      },
    };
  }
  return undefined;
}

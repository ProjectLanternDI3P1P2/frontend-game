import { describe, expect, it } from "vitest";
import { toTelemetryLogEntry } from "../../../server/utils/telemetry-entry";

const base = { route: "/dungeon/:runId", version: "1.4.2" };

describe("toTelemetryLogEntry — ADR-FE-019 signals", () => {
  it.each([
    ["gateway.retry", "network", 250],
    ["gateway.retry", "timeout", 500],
    ["gateway.retry", "server", 1000],
    ["journey.run-start", "started", 840],
    ["journey.run-start", "failed", 3000],
  ])("logs %s with the outcome %s", (name, rating, value) => {
    expect(
      toTelemetryLogEntry({ ...base, type: "custom-timing", name, value, rating }),
    ).toMatchObject({
      level: "information",
      properties: { eventType: "custom-timing", name, rating, value },
    });
  });

  it("refuses an outcome that is not in the closed list of the signal", () => {
    expect(
      toTelemetryLogEntry({
        ...base,
        type: "custom-timing",
        name: "gateway.retry",
        value: 250,
        rating: "started",
      }),
    ).toBeUndefined();
    expect(
      toTelemetryLogEntry({
        ...base,
        type: "custom-timing",
        name: "journey.run-start",
        value: 250,
        rating: "server",
      }),
    ).toBeUndefined();
  });
});

describe("toTelemetryLogEntry", () => {
  it("keeps the Web Vitals and browser errors it accepted before", () => {
    expect(
      toTelemetryLogEntry({
        ...base,
        type: "web-vital",
        name: "LCP",
        value: 1800,
        rating: "good",
      }),
    ).toMatchObject({ level: "information", properties: { eventType: "web-vital" } });
    expect(
      toTelemetryLogEntry({ ...base, type: "browser-error", name: "window.error" }),
    ).toMatchObject({ level: "error", properties: { eventType: "browser-error" } });
  });

  it.each(["chosen", "unrecognized", "player-default", "no-hero", "unavailable"])(
    "logs the dungeon hero's look outcome %s with its duration",
    (rating) => {
      expect(
        toTelemetryLogEntry({
          ...base,
          type: "custom-timing",
          name: "dungeon.hero-appearance",
          value: 412,
          rating,
        }),
      ).toEqual({
        level: "information",
        message: "Custom timing measured",
        properties: {
          eventType: "custom-timing",
          name: "dungeon.hero-appearance",
          value: 412,
          rating,
          // The run id is user data: only the first segment of the route is kept.
          route: "/dungeon",
          version: "1.4.2",
        },
      });
    },
  );

  it.each([
    [
      "an unknown timing name",
      { name: "dungeon.anything", value: 10, rating: "chosen" },
    ],
    [
      "an unknown outcome",
      { name: "dungeon.hero-appearance", value: 10, rating: "<script>" },
    ],
    [
      "a negative duration",
      { name: "dungeon.hero-appearance", value: -1, rating: "chosen" },
    ],
    [
      "an absurd duration",
      { name: "dungeon.hero-appearance", value: 1e9, rating: "chosen" },
    ],
    [
      "a duration as text",
      { name: "dungeon.hero-appearance", value: "10", rating: "chosen" },
    ],
    ["no outcome", { name: "dungeon.hero-appearance", value: 10 }],
  ])("refuses a custom timing with %s", (_case, event) => {
    expect(
      toTelemetryLogEntry({ ...base, type: "custom-timing", ...event }),
    ).toBeUndefined();
  });

  it("refuses a Web Vital rating used as a timing outcome, and the reverse", () => {
    expect(
      toTelemetryLogEntry({
        ...base,
        type: "custom-timing",
        name: "dungeon.hero-appearance",
        value: 10,
        rating: "good",
      }),
    ).toBeUndefined();
    expect(
      toTelemetryLogEntry({
        ...base,
        type: "web-vital",
        name: "LCP",
        value: 10,
        rating: "chosen",
      }),
    ).toBeUndefined();
  });

  it("refuses an event from an unknown route or without a version", () => {
    const timing = {
      type: "custom-timing",
      name: "dungeon.hero-appearance",
      value: 10,
      rating: "chosen",
    };
    expect(
      toTelemetryLogEntry({ ...timing, route: "/admin", version: "1" }),
    ).toBeUndefined();
    expect(toTelemetryLogEntry({ ...timing, route: "/dungeon" })).toBeUndefined();
  });
});

import { expect, it } from "vitest";
import { runDuration, summarizeRunLoot } from "../runRecap";
import type { RunRewardSummary } from "~/features/rewards/types";

it("counts shared copies per recipient and merges repeated loot across causes", () => {
  const reward = {
    itemId: "potion",
    name: "Health potion",
    rarity: "COMMON",
    quantity: 2,
    kind: "SHARED_PER_PARTICIPANT" as const,
    recipients: ["a", "b"].map((heroId) => ({
      heroId,
      playerId: null,
      itemInstanceId: null,
    })),
  };
  const summary: RunRewardSummary = {
    dungeonRunId: "run",
    viewerPlayerId: null,
    distributions: [
      { sourceType: "CHEST", causeId: "chest-1", rewards: [reward] },
      { sourceType: "BOSS", causeId: "boss", rewards: [{ ...reward, quantity: 1 }] },
    ],
  };
  expect(summarizeRunLoot(summary)).toEqual([
    {
      itemId: "potion",
      name: "Health potion",
      rarity: "common",
      quantity: 6,
      recipients: ["a", "b"],
    },
  ]);
  expect(summarizeRunLoot(null)).toEqual([]);
});

it("uses a confirmed ending to show duration and rejects invalid timestamps", () => {
  expect(runDuration("2026-01-01T00:00:00Z", "2026-01-01T01:24:38Z")).toBe(
    "1h 24m 38s",
  );
  expect(runDuration("2026-01-01T00:00:00Z", null)).toBeNull();
  expect(runDuration("invalid", "invalid")).toBeNull();
  expect(runDuration("2026-01-02T00:00:00Z", "2026-01-01T00:00:00Z")).toBeNull();
});

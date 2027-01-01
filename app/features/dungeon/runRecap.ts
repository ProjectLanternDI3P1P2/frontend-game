import { normalizeRarity } from "../rewards/rewardRules";
import type { RunRewardSummary } from "~/features/rewards/types";

export interface RunLoot {
  itemId: string;
  name: string;
  rarity: string;
  quantity: number;
  recipients: string[];
}

/** Count awarded copies, including one copy for every shared-reward recipient. */
export function summarizeRunLoot(summary: RunRewardSummary | null): RunLoot[] {
  const items = new Map<string, RunLoot>();
  for (const distribution of summary?.distributions ?? []) {
    for (const reward of distribution.rewards) {
      const quantity = reward.quantity * reward.recipients.length;
      if (!quantity) continue;
      const rarity = normalizeRarity(reward.rarity);
      const key = `${reward.itemId}:${rarity}`;
      const item = items.get(key) ?? {
        itemId: reward.itemId,
        name: reward.name,
        rarity,
        quantity: 0,
        recipients: [],
      };
      item.quantity += quantity;
      item.recipients = [
        ...new Set([...item.recipients, ...reward.recipients.map((r) => r.heroId)]),
      ];
      items.set(key, item);
    }
  }
  return [...items.values()];
}

export function runDuration(
  startedAt: string,
  endedAt: string | null | undefined,
): string | null {
  if (!endedAt) return null;
  const seconds = Math.floor((Date.parse(endedAt) - Date.parse(startedAt)) / 1000);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  const minutes = Math.floor(seconds / 60);
  return `${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)}h ` : ""}${minutes % 60}m ${seconds % 60}s`;
}

import { useGateway } from "~/shared/composables/useGateway";
import type { GatewayClient } from "~/shared/utils/gateway";

export interface RunCombatHero {
  heroId: string;
  name: string;
  classCode: string | null;
  level: number;
  damageDealt: number;
  healingDone: number;
  wonCombatIds: string[];
}
export interface RunCombatSummary {
  runId: string;
  isComplete: boolean;
  lastCombatEndedAt: string | null;
  heroes: RunCombatHero[];
  totals: {
    combats: number;
    victories: number;
    defeats: number;
    rounds: number;
    damageDealt: number;
    damageTaken: number;
    healingDone: number;
    manaRestored: number;
    enemiesDefeated: number;
    bossesDefeated: number;
    subBossesDefeated: number;
    criticalHits: number;
    attacks: number;
    abilitiesUsed: number;
    itemsUsed: number;
  };
}
export function createRunCombatApi(client: GatewayClient) {
  return {
    getSummary(runId: string, signal?: AbortSignal) {
      return client.get<RunCombatSummary>(
        `combats/runs/${encodeURIComponent(runId)}/summary`,
        { signal, optional: true },
      );
    },
  };
}
export function useRunCombatApi() {
  return createRunCombatApi(useGateway());
}

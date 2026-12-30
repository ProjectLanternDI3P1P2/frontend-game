<script setup lang="ts">
import { ref } from "vue";
import DungeonRunOutcome from "~/features/dungeon/components/DungeonRunOutcome.vue";
import type { DungeonRunResponse } from "~/features/dungeon/types";
import { PLAY_PATH } from "~/features/player/lobbyClosure";
import type { RunRecapDetails } from "~/features/dungeon/composables/useRunRecap";
import type { SessionHero, HeroClassCode } from "~/features/player/types";

useHead({ title: "End of expedition preview" });
const router = useRouter();
const preview = ref<DungeonRunResponse | null>(null);
const previewId = ref(0);
const details = ref<RunRecapDetails>();

function show(status: "won" | "lost" | "abandoned") {
  previewId.value += 1;
  preview.value = {
    id: `preview-${previewId.value}`,
    gameSessionId: "preview",
    seed: "DGPEAP9GWJKZF",
    generatorVersion: 4,
    status,
    dungeonLevel: 2,
    floorCount: 4,
    currentFloor: status === "won" ? 3 : 1,
    hero: { x: 0, y: 0 },
    turn: status === "won" ? 428 : 173,
    floorBossDefeated: status === "won",
    currentRoomId: null,
    elementsHere: [],
    mobs: [],
    killedMobs: [],
    discoveredRoomIds: [0, 1, 2, 3, 4],
    visitedTiles: "",
    openedChestElementIds: ["chest-1", "chest-2"],
    startedAt: "2026-01-01T00:00:00Z",
    heroes: [],
  };
  const members: SessionHero[] = ["Aster", "Mira", "Torren", "Jun"].map((name, i) => ({
    id: `hero-${i}`,
    name,
    classCode: (["warrior", "mage", "shaman", "warrior"] as HeroClassCode[])[i]!,
    level: [4, 5, 4, 3][i]!,
    playerId: `player-${i}`,
    appearance: {
      gender: i % 2 ? "female" : "male",
      skinTone: 3 + i,
      hairStyle: "bob1",
      hairColor: 2 + i,
    },
  }));
  preview.value.heroes = members.map((m, i) => ({
    heroId: m.id,
    currentHp: status === "lost" || i === 3 ? 0 : 42,
    currentMana: 12,
    ghost: status === "lost" || i === 3,
  }));
  const xp = status === "won" ? 956 : 320;
  details.value = {
    session: {
      alreadyExists: false,
      sessionId: "preview",
      creatorPlayerId: "player-0",
      state:
        status === "won" ? "Completed" : status === "lost" ? "Defeated" : "Abandoned",
      mode: "Group",
      members,
      dungeonRunId: preview.value.id,
      dungeonSeed: preview.value.seed,
      failureReason: null,
      createdAt: preview.value.startedAt,
      startedAt: preview.value.startedAt,
      lastActiveAt: null,
      endedAt: status === "won" ? "2026-01-01T00:24:38Z" : "2026-01-01T00:12:06Z",
    },
    combat: {
      runId: preview.value.id,
      isComplete: true,
      lastCombatEndedAt: null,
      totals: {
        combats: status === "won" ? 16 : 7,
        victories: status === "won" ? 16 : 6,
        defeats: status === "won" ? 0 : 1,
        rounds: 48,
        damageDealt: 12840,
        damageTaken: 3260,
        healingDone: 1840,
        manaRestored: 260,
        enemiesDefeated: status === "won" ? 38 : 17,
        bossesDefeated: status === "won" ? 4 : 1,
        subBossesDefeated: 0,
        criticalHits: 23,
        attacks: 126,
        abilitiesUsed: 42,
        itemsUsed: 9,
      },
      heroes: members.map((m, i) => ({
        heroId: m.id,
        name: m.name,
        classCode: m.classCode,
        level: m.level,
        damageDealt: [4680, 5120, 1840, 1200][i]!,
        healingDone: i === 2 ? 1840 : 0,
        wonCombatIds: [],
      })),
    },
    progress: Object.fromEntries(
      members.map((m, i) => [
        m.id,
        {
          heroId: m.id,
          level: m.level,
          xpIntoLevel: [2680, 1240, 3840, 960][i]!,
          xpForNextLevel: 100 * m.level * (m.level + 9),
          lastCombatId: "preview-combat",
          lastCombatXp: 118,
          runXp: i === 3 ? 320 : xp,
          runCombatIds: [],
        },
      ]),
    ),
    rewards: {
      dungeonRunId: preview.value.id,
      viewerPlayerId: "player-0",
      distributions: [
        {
          sourceType: "BOSS",
          causeId: "boss",
          rewards: [
            {
              kind: "UNIQUE",
              itemId: "sword",
              name: "Embersteel sword",
              rarity: "RARE",
              quantity: 1,
              recipients: [
                {
                  heroId: "hero-0",
                  playerId: "player-0",
                  itemInstanceId: "sword-instance",
                },
              ],
            },
            {
              kind: "UNIQUE",
              itemId: "ring",
              name: "Arcane ring",
              rarity: "MAGIC",
              quantity: 1,
              recipients: [
                {
                  heroId: "hero-1",
                  playerId: "player-1",
                  itemInstanceId: "ring-instance",
                },
              ],
            },
          ],
        },
        {
          sourceType: "CHEST",
          causeId: "chest",
          rewards: [
            {
              kind: "SHARED_PER_PARTICIPANT",
              itemId: "potion",
              name: "Health potion",
              rarity: "COMMON",
              quantity: 2,
              recipients: members.map((m) => ({
                heroId: m.id,
                playerId: m.playerId!,
                itemInstanceId: null,
              })),
            },
            {
              kind: "UNIQUE",
              itemId: "amulet",
              name: "Amulet of protection",
              rarity: "LEGENDARY",
              quantity: 1,
              recipients: [
                {
                  heroId: "hero-2",
                  playerId: "player-2",
                  itemInstanceId: "amulet-instance",
                },
              ],
            },
          ],
        },
      ],
    },
  };
}
</script>

<template>
  <div>
    <NuxtLink to="/demo">← Component library</NuxtLink>
    <h1>End of expedition</h1>
    <p>Preview the animation and recap with sample data. No expedition is started.</p>
    <p>Back to camp returns to the camp screen, just as at the end of a run.</p>
    <div class="run-preview__actions">
      <UiButton @click="show('won')">Preview victory</UiButton>
      <UiButton @click="show('lost')">Preview defeat</UiButton>
      <UiButton @click="show('abandoned')">Preview abandonment</UiButton>
    </div>
    <DungeonRunOutcome
      v-if="preview"
      :key="preview.id"
      :run="preview"
      :rooms-visited="5"
      :rooms-total="8"
      :details="details"
      @leave="router.replace(PLAY_PATH)"
    />
  </div>
</template>

<style scoped lang="scss">
.run-preview__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
  margin-block: var(--space-5);
}
</style>

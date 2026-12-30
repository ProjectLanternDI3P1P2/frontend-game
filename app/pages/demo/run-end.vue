<script setup lang="ts">
import { ref } from "vue";
import DungeonRunOutcome from "~/features/dungeon/components/DungeonRunOutcome.vue";
import type { DungeonRunResponse } from "~/features/dungeon/types";
import { PLAY_PATH } from "~/features/player/lobbyClosure";

useHead({ title: "End of expedition preview" });
const router = useRouter();
const preview = ref<DungeonRunResponse | null>(null);
const previewId = ref(0);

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
    heroes: [
      {
        heroId: "preview-hero",
        currentHp: status === "lost" ? 0 : 42,
        currentMana: 12,
        ghost: status === "lost",
      },
    ],
  };
}
</script>

<template>
  <div>
    <NuxtLink to="/demo">← Component library</NuxtLink>
    <h1>End of expedition</h1>
    <p>Preview the animation and recap with sample data. No expedition is started.</p>
    <p>The Leave button returns to camp, just as at the end of a run.</p>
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

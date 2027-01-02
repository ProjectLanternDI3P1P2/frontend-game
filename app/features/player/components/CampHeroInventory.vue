<script setup lang="ts">
import { ref, shallowRef, watch } from "vue";
import HeroInventoryStats from "~/features/reward/components/HeroInventoryStats.vue";
import HeroInventoryView from "~/features/reward/components/HeroInventoryView.vue";
import type { InventoryItem } from "~/features/reward/types";
import { usePlayerApi } from "../api/playerApi";
import { useCampHeroProgress } from "../composables/useHeroProgress";
import type { HeroSheet, HeroSummary } from "../types";
import CampScenery from "./CampScenery.vue";

const props = defineProps<{ hero: HeroSummary }>();
const emit = defineEmits<{
  busyChange: [busy: boolean];
  equipmentRead: [items: InventoryItem[] | undefined];
  equipmentChanged: [];
}>();
const sheet = shallowRef<HeroSheet>();
const statsExpanded = ref(false);
const playerApi = usePlayerApi();
const { xp, xpStatus, reload } = useCampHeroProgress(() => props.hero.id);

watch(
  () => props.hero.id,
  async (id, _, onCleanup) => {
    const request = new AbortController();
    onCleanup(() => request.abort());
    sheet.value = undefined;
    const heroSheet = await playerApi
      .getHeroSheet("me", id, request.signal)
      .catch(() => undefined);
    if (!request.signal.aborted) sheet.value = heroSheet;
  },
  { immediate: true },
);
</script>

<template>
  <HeroInventoryView
    :hero-id="hero.id"
    :hero="sheet ?? hero"
    @busy-change="emit('busyChange', $event)"
    @equipment-read="emit('equipmentRead', $event)"
    @equipment-changed="emit('equipmentChanged')"
  >
    <template #portrait-scenery><CampScenery view="portrait" /></template>
    <template #stats="{ equipped, weaponBaseDamage, inventory }">
      <HeroInventoryStats
        v-model:expanded="statsExpanded"
        :hero="sheet ?? hero"
        :progress="xp"
        :xp-status="xpStatus"
        :equipped="equipped"
        :inventory="inventory"
        :weapon-base-damage="weaponBaseDamage"
        framed
        mobile-collapsible
        @retry-xp="reload"
      />
    </template>
  </HeroInventoryView>
</template>

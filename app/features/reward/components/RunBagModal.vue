<script setup lang="ts">
/**
 * The hero's bag, opened without leaving the dungeon. Equipment put on here counts from
 * the next fight: Reward gives it to Combat when that fight opens.
 */
import { nextTick, onMounted, ref } from "vue";
import { usePlayerApi } from "~/features/player/api/playerApi";
import type { HeroSummary } from "~/features/player/types";
import HeroInventoryView from "./HeroInventoryView.vue";
import UiButton from "~/shared/ui/UiButton.vue";
import UiModal, { ModalSize } from "~/shared/ui/UiModal.vue";

const props = defineProps<{ heroId: string }>();
defineEmits<{ close: [] }>();

/** Only to draw who wears the equipment: the bag opens whether it answers or not. */
const hero = ref<HeroSummary | null>(null);
const closeButton = ref<{ $el: HTMLElement } | null>(null);
// The board keeps the arrow keys while it has the focus: the dialog takes it.
onMounted(async () => {
  await nextTick();
  closeButton.value?.$el?.focus?.();
  const heroes = await usePlayerApi()
    .listHeroes()
    .catch(() => [] as HeroSummary[]);
  hero.value = heroes.find(({ id }) => id === props.heroId) ?? null;
});
</script>

<template>
  <UiModal
    :model-value="true"
    title="Inventory"
    :size="ModalSize.LG"
    dialog-class="run-bag"
    @close="$emit('close')"
  >
    <p class="run-bag__hint">
      Equipment counts from your next fight. Potions are used during a fight.
    </p>
    <!-- The page header, the only user of the player id, is hidden in a run. -->
    <HeroInventoryView player-id="" :hero-id="heroId" :hero="hero" in-run />
    <template #footer>
      <UiButton ref="closeButton" @click="$emit('close')">Back to the dungeon</UiButton>
    </template>
  </UiModal>
</template>

<style scoped lang="scss">
.run-bag__hint {
  margin: 0 0 var(--space-4);
  color: var(--color-text-muted);
}
</style>

<style lang="scss">
// The inventory lays the hero, the bags and the picked item side by side: give it room.
.ui-modal__dialog.ui-modal__dialog--lg.run-bag {
  width: min(100%, 72rem);
  max-width: none;
}
</style>

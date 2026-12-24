<script setup lang="ts">
import UiBadge, { BadgeSize, BadgeTone } from "~/shared/ui/UiBadge.vue";
import { newGamePlusLabel } from "../utils/newGamePlus";

defineProps<{ dungeonLevel?: number }>();
</script>

<template>
  <UiBadge
    v-if="newGamePlusLabel(dungeonLevel)"
    :tone="BadgeTone.ARCANE"
    :size="BadgeSize.SM"
    outlined
    class="new-game-plus"
    >{{ newGamePlusLabel(dungeonLevel) }}</UiBadge
  >
</template>

<style scoped lang="scss">
// Sits inside a line of text: the usual badge padding would make the line taller.
.new-game-plus.ui-badge {
  padding: 0 var(--space-1);
}
</style>

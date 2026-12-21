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
    >{{ newGamePlusLabel(dungeonLevel) }}</UiBadge
  >
</template>

<script setup lang="ts">
/** Level and XP of a hero. The text says it all: the bar itself is decorative. */
import UiProgressBar from "~/shared/ui/UiProgressBar.vue";
import type { HeroProgress } from "../types";

withDefaults(
  defineProps<{
    progress: HeroProgress;
    /** One small line, wrapping when it lacks room, for tight places. */
    compact?: boolean;
    /** Override or omit the level when it is already part of the hero sheet. */
    levelLabel?: string | false;
  }>(),
  { levelLabel: undefined },
);
</script>

<template>
  <div class="hero-xp" :class="{ 'hero-xp--compact': compact }">
    <span v-if="levelLabel !== false" class="hero-xp__level">{{
      levelLabel ?? `Lv ${progress.level}`
    }}</span>
    <UiProgressBar
      class="hero-xp__bar"
      aria-hidden="true"
      :value="progress.xpIntoLevel"
      :max="progress.xpForNextLevel"
    />
    <span class="hero-xp__points">
      {{ progress.xpIntoLevel }} / {{ progress.xpForNextLevel }} XP
    </span>
  </div>
</template>

<style scoped lang="scss">
.hero-xp {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-1) var(--space-2);
  font-size: var(--font-size-sm);
  font-variant-numeric: tabular-nums;
  line-height: var(--line-height-tight);

  // The full form: the bar on its own line, under the text.
  &__bar {
    flex: 1 0 100%;
    order: 1;
  }

  &__level {
    font-weight: var(--font-weight-bold);
  }

  &--compact {
    justify-content: start;
    row-gap: 0;
    font-size: var(--font-size-xs);
  }

  &--compact &__bar {
    flex: 1 1 var(--space-6);
    order: 0;
  }

  &--compact :deep(progress) {
    height: var(--space-2);
  }
}
</style>

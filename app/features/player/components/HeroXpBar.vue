<script setup lang="ts">
/** Level and XP of a hero. The text says it all: the bar itself is decorative. */
import UiProgressBar from "~/shared/ui/UiProgressBar.vue";
import type { HeroProgress } from "../types";

defineProps<{
  progress?: HeroProgress;
  pending?: boolean;
  /** One small line, wrapping when it lacks room, for tight places. */
  compact?: boolean;
}>();
</script>

<template>
  <div class="hero-xp" :class="{ 'hero-xp--compact': compact }">
    <span v-if="$slots.level || progress" class="hero-xp__level">
      <slot name="level">
        <template v-if="progress">Lv {{ progress.level }}</template>
      </slot>
    </span>
    <template v-if="progress">
      <UiProgressBar
        class="hero-xp__bar"
        aria-hidden="true"
        framed
        :value="progress.xpIntoLevel"
        :max="progress.xpForNextLevel"
      />
      <span class="hero-xp__points">
        {{ progress.xpIntoLevel }} / {{ progress.xpForNextLevel }} XP
      </span>
    </template>
    <template v-else-if="pending">
      <span class="hero-xp__points" role="status">Loading XP…</span>
      <span class="hero-xp__bar hero-xp__bar--pending" aria-hidden="true" />
    </template>
    <slot name="heading-action" />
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

  &__bar--pending {
    height: calc(3 * var(--pixel));
    margin-block: var(--pixel);
    background: var(--color-surface-overlay);
  }

  &__level {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
    font-weight: var(--font-weight-bold);
  }

  &--compact {
    justify-content: start;
    row-gap: 0;
    font-size: var(--font-size-xs);
  }

  &--compact &__bar {
    --progress-track-height: var(--space-2);
    flex: 1 1 var(--space-6);
    order: 0;
  }
}
</style>

<script setup lang="ts">
import { computed } from "vue";
import type { AchievementScope } from "../api/leaderboardApi";
import type { achievementSummary } from "../achievements";
import { messages, type RankingLocale } from "../messages";

const props = defineProps<{
  scope: AchievementScope;
  locale: RankingLocale;
  summaries: Record<AchievementScope, ReturnType<typeof achievementSummary>>;
  noHero: boolean;
}>();
defineEmits<{ select: [scope: AchievementScope] }>();
const t = computed(() => messages[props.locale]);
const scopes = ["hero", "player"] as const;
</script>

<template>
  <fieldset class="scopes">
    <legend class="visually-hidden">{{ t.scope }}</legend>
    <button
      v-for="name in scopes"
      :key="name"
      type="button"
      :aria-pressed="scope === name"
      :disabled="noHero && name === 'hero'"
      @click="$emit('select', name)"
    >
      <span class="scopes__label">{{ name === "player" ? t.account : t.hero }}</span>
      <span v-if="summaries[name].total" class="scopes__count">
        <span class="visually-hidden">{{ t.unlocked }} · </span
        >{{ summaries[name].unlocked }} / {{ summaries[name].total }}
      </span>
      <span v-else class="scopes__empty">{{
        noHero && name === "hero" ? t.noHero : "—"
      }}</span>
      <span class="scopes__track" aria-hidden="true">
        <span
          v-if="summaries[name].total"
          :style="{
            width: (summaries[name].unlocked / summaries[name].total) * 100 + '%',
          }"
        />
      </span>
    </button>
  </fieldset>
</template>

<style scoped lang="scss">
.scopes {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  min-inline-size: 0;
  gap: var(--space-3);
  border: 0;
  padding: 0;
  margin: 0;
  button {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: var(--space-2);
    border: 0;
    padding: var(--space-3);
    background-color: var(--color-surface-raised);
    color: var(--color-text-muted);
    box-shadow: var(--frame-subtle);
    line-height: var(--line-height-tight);
    cursor: pointer;
    &:disabled {
      cursor: default;
    }
    &:hover:enabled,
    &[aria-pressed="true"] {
      color: var(--color-text-highlight);
    }
    &[aria-pressed="true"] {
      background-color: var(--color-surface-overlay);
      box-shadow: var(--frame-accent);
    }
    &:last-child .scopes__track span {
      background: var(--color-arcane);
    }
  }
  &__label {
    font-family: var(--font-family-display);
    font-size: var(--font-size-lg);
  }
  &__count,
  &__empty {
    text-align: end;
    font-size: var(--font-size-sm);
  }
  &__empty {
    font-size: var(--font-size-xs);
  }
  &__track {
    grid-column: 1 / -1;
    block-size: var(--space-2);
    background: var(--color-surface-sunken);
    span {
      display: block;
      block-size: 100%;
      background: var(--color-accent);
    }
  }
  @media (max-width: 32rem) {
    button {
      padding: var(--space-2);
      gap: var(--space-1);
    }
    &__label {
      font-size: 1.25rem;
    }
  }
}
</style>

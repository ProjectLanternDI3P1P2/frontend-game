<script setup lang="ts">
import NewGamePlusBadge from "~/features/player/components/NewGamePlusBadge.vue";
import type { SessionHero } from "~/features/player/types";

defineProps<{ member: SessionHero; owner: boolean }>();
</script>

<template>
  <li
    class="lobby-member"
    :class="{
      'lobby-member--owner': owner,
      'lobby-member--ready': !owner && member.isReady,
    }"
  >
    <strong>{{ member.name }}</strong>
    <span class="lobby-member__status" aria-live="polite">
      {{ owner ? "Owner" : member.isReady ? "Ready" : "Not ready" }}
    </span>
    <span class="lobby-member__details">
      <span class="lobby-member__class">{{ member.classCode }}</span> level
      {{ member.level }}
      <NewGamePlusBadge :dungeon-level="member.dungeonLevel" />
    </span>
  </li>
</template>

<style scoped lang="scss">
.lobby-member {
  --member-border: var(--color-border-strong);
  --member-status: var(--color-text-muted);

  display: flex;
  min-inline-size: 0;
  flex-wrap: wrap;
  align-content: start;
  align-items: baseline;
  gap: var(--space-1) var(--space-2);
  border: var(--pixel) solid var(--member-border);
  padding: var(--space-2);
  background: var(--color-surface-overlay);

  strong {
    overflow-wrap: anywhere;
  }

  &--owner {
    --member-border: var(--color-text-highlight);
    --member-status: var(--color-text-highlight);
  }

  &--ready {
    --member-border: var(--color-success);
    --member-status: var(--color-success);
  }

  &__status {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--member-status);
    font-size: var(--font-size-sm);

    &::before {
      inline-size: 0.5rem;
      block-size: 0.5rem;
      flex: none;
      border: 1px solid currentColor;
      border-radius: 50%;
      content: "";
    }
  }

  &--ready &__status::before {
    background: currentColor;
  }

  &--owner &__status::before {
    inline-size: 1rem;
    block-size: 0.625rem;
    border: 0;
    border-radius: 0;
    background: linear-gradient(currentColor 80%, var(--color-accent) 80%);
    clip-path: polygon(
      0 20%,
      12.5% 20%,
      12.5% 40%,
      37.5% 40%,
      37.5% 20%,
      43.75% 20%,
      43.75% 0,
      56.25% 0,
      56.25% 20%,
      62.5% 20%,
      62.5% 40%,
      87.5% 40%,
      87.5% 20%,
      100% 20%,
      100% 60%,
      87.5% 60%,
      87.5% 100%,
      12.5% 100%,
      12.5% 60%,
      0 60%
    );
  }

  &__details {
    inline-size: 100%;
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }

  &__class {
    text-transform: capitalize;
  }
}
</style>

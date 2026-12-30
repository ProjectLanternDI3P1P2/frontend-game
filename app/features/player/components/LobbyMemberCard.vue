<script setup lang="ts">
import UiButton, { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";
import HeroPortraitPlaceholder from "~/features/player/components/HeroPortraitPlaceholder.vue";
import NewGamePlusBadge from "~/features/player/components/NewGamePlusBadge.vue";
import type { SessionHero } from "~/features/player/types";

defineProps<{
  member: SessionHero;
  owner: boolean;
  you: boolean;
  canViewSheet?: boolean;
  canOpenInventory?: boolean;
  appearance?: SessionHero["appearance"];
  equipment?: NonNullable<SessionHero["equipment"]>;
}>();
defineEmits<{
  "view-sheet": [event: MouseEvent];
  "open-inventory": [event: MouseEvent];
}>();
</script>

<template>
  <li
    class="lobby-member"
    :class="{
      'lobby-member--owner': owner,
      'lobby-member--ready': !owner && member.isReady,
    }"
  >
    <div class="lobby-member__identity">
      <HeroPortraitPlaceholder
        :class-code="member.classCode"
        :appearance="appearance"
        :equipment="equipment"
        thumbnail
        aria-hidden="true"
      />
      <div class="lobby-member__name">
        <strong :title="member.name">{{ member.name }}</strong>
        <small v-if="you" class="lobby-member__you">You</small>
      </div>
    </div>
    <span class="lobby-member__status" aria-live="polite">
      {{ owner ? "Owner" : member.isReady ? "Ready" : "Not ready" }}
    </span>
    <span class="lobby-member__details">
      <span class="lobby-member__class">{{ member.classCode }}</span> level
      {{ member.level }}
      <NewGamePlusBadge :dungeon-level="member.dungeonLevel" />
    </span>
    <UiButton
      v-if="canViewSheet"
      class="lobby-member__action"
      :size="ButtonSize.SM"
      :variant="ButtonVariant.GHOST"
      :aria-label="`View sheet for ${member.name}`"
      aria-haspopup="dialog"
      @click="$emit('view-sheet', $event)"
      >View sheet</UiButton
    >
    <UiButton
      v-if="you && canOpenInventory"
      class="lobby-member__action"
      :size="ButtonSize.SM"
      :variant="ButtonVariant.GHOST"
      aria-haspopup="dialog"
      @click="$emit('open-inventory', $event)"
      >Inventory</UiButton
    >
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
  align-items: center;
  gap: var(--space-1) var(--space-2);
  border: var(--pixel) solid var(--member-border);
  padding: var(--space-2);
  background: var(--color-surface-overlay);

  &__identity {
    display: flex;
    min-inline-size: 0;
    align-items: center;
    gap: var(--space-2);
  }

  &__name {
    display: grid;
    min-inline-size: 0;
    justify-items: start;

    strong {
      max-inline-size: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  &__you {
    padding-inline: var(--space-1);
    background: var(--color-surface-sunken);
    color: var(--color-text-muted);
    font-size: var(--font-size-xs);
    line-height: 1.2;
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
    flex: 1 1 7rem;
    min-inline-size: 0;
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }

  &__class {
    text-transform: capitalize;
  }

  &__action {
    max-inline-size: 100%;
    padding-inline: var(--space-2);
  }
}
</style>

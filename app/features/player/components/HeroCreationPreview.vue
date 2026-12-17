<script setup lang="ts">
import { ButtonVariant } from "~/shared/ui/UiButton.vue";
import type { HeroAppearance } from "../appearance";
import type { HeroClassOption } from "../types";
import DungeonHall from "~/components/DungeonHall.vue";
import HeroSprite from "./HeroSprite.vue";

defineProps<{
  name: string;
  heroClass: HeroClassOption | null;
  appearance?: HeroAppearance | null;
  canConfirm: boolean;
  busy: boolean;
}>();

defineEmits<{ cancel: []; confirm: [] }>();
</script>

<template>
  <aside class="hero-creation-preview" aria-label="Hero preview">
    <DungeonHall class="hero-creation-preview__portrait">
      <HeroSprite
        :class-code="heroClass?.code ?? null"
        :appearance="appearance"
        :scale="5"
        animated
        :label="`${name.trim() || 'Hero'} preview`"
      />
    </DungeonHall>
    <h2>{{ name.trim() || "Choose a name" }}</h2>
    <p class="hero-creation-preview__class">
      {{ heroClass?.label ?? "Choose a class" }}
    </p>
    <p class="hero-creation-preview__description">
      {{ heroClass?.description ?? "Choose a name and a class to preview your hero." }}
    </p>
    <div class="hero-creation-preview__actions">
      <UiButton :variant="ButtonVariant.GHOST" @click="$emit('cancel')"
        >Cancel</UiButton
      >
      <UiButton
        :variant="ButtonVariant.PRIMARY"
        :disabled="!canConfirm"
        :busy="busy"
        @click="$emit('confirm')"
        >Confirm</UiButton
      >
    </div>
  </aside>
</template>

<style scoped lang="scss">
.hero-creation-preview {
  display: grid;
  min-width: 0;
  align-content: start;
  gap: var(--space-2);
  padding-bottom: var(--space-5);
  background: var(--color-surface-raised);
  box-shadow: var(--frame-subtle);

  @include bp.from("lg") {
    position: sticky;
    top: 6rem;
  }

  > :not(.hero-creation-preview__portrait) {
    margin-inline: var(--space-5);
  }

  &__portrait {
    --hall-pixel: 3px;

    height: 19rem;
    margin-bottom: var(--space-3);
    padding-bottom: 2.5rem;
  }

  h2 {
    min-width: 0;
    font-size: var(--font-size-xl);
    overflow-wrap: anywhere;
  }

  &__class {
    color: var(--color-text-highlight);
  }

  &__description {
    color: var(--color-text-muted);
  }

  &__actions {
    display: flex;
    gap: var(--space-4);
    margin-top: var(--space-4);

    > :last-child {
      flex: 1;
    }
  }
}
</style>

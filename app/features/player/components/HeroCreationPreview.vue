<script setup lang="ts">
import { ButtonType, ButtonVariant } from "~/shared/ui/UiButton.vue";
import type { HeroAppearance } from "../appearance";
import type { HeroClassOption } from "../types";
import DungeonHall from "~/components/DungeonHall.vue";
import HeroSprite from "./HeroSprite.vue";

defineProps<{
  formId: string;
  name: string;
  heroClass: HeroClassOption | null;
  appearance?: HeroAppearance | null;
  canConfirm: boolean;
  busy: boolean;
}>();

defineEmits<{ cancel: [] }>();
</script>

<template>
  <aside class="hero-creation-preview" aria-label="Hero preview">
    <div class="hero-creation-preview__hero scroll-pane">
      <DungeonHall class="hero-creation-preview__portrait">
        <HeroSprite
          :class-code="heroClass?.code ?? null"
          :appearance="appearance"
          :scale="5"
          animated
          :label="`${name.trim() || 'Hero'} preview`"
        />
      </DungeonHall>
      <div class="hero-creation-preview__summary">
        <h2>{{ name.trim() || "Choose a name" }}</h2>
        <p class="hero-creation-preview__class">
          {{ heroClass?.label ?? "Choose a class" }}
        </p>
        <p class="hero-creation-preview__description">
          {{
            heroClass?.description ?? "Choose a name and a class to preview your hero."
          }}
        </p>
      </div>
    </div>
    <div class="hero-creation-preview__actions">
      <UiButton :variant="ButtonVariant.GHOST" @click="$emit('cancel')"
        >Cancel</UiButton
      >
      <UiButton
        :variant="ButtonVariant.PRIMARY"
        :type="ButtonType.SUBMIT"
        :form="formId"
        :disabled="!canConfirm"
        :busy="busy"
        >Confirm</UiButton
      >
    </div>
  </aside>
</template>

<style scoped lang="scss">
.hero-creation-preview {
  display: grid;
  min-inline-size: 0;
  min-block-size: 0;
  grid-template-rows: minmax(0, 1fr) auto;
  align-self: start;
  max-block-size: 100%;
  gap: var(--space-2);
  background: var(--color-surface-raised);
  box-shadow: var(--frame-subtle);

  &__hero {
    display: grid;
    align-content: start;
  }

  &__summary {
    display: grid;
    min-inline-size: 0;
    align-content: center;
    gap: var(--space-2);
    padding: var(--space-3);
  }

  &__portrait {
    --hall-pixel: 3px;

    block-size: clamp(5rem, 29dvh, 17rem);
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    padding-block-end: clamp(0rem, 2dvh, 2.5rem);

    :deep(canvas) {
      max-block-size: 100%;
      object-fit: contain;
    }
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
    flex-wrap: wrap;
    gap: var(--space-2);
    padding: 0 var(--space-3) var(--space-3);

    > :last-child {
      flex: 1;
    }
  }
}

@media (max-width: 767px) {
  .hero-creation-preview {
    &__hero {
      grid-template-columns: minmax(5rem, 0.5fr) minmax(0, 1fr);
    }
    &__portrait {
      block-size: clamp(3.75rem, 11dvh, 7rem);
      padding: 0;
    }
    &__summary {
      gap: var(--space-1);
      padding: var(--space-2);
    }
    &__description {
      display: none;
    }
    h2 {
      font-size: var(--font-size-lg);
    }
  }
}
</style>

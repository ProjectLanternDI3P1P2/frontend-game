<script setup lang="ts">
import { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";
import { HERO_ROSTER_CAPACITY, type HeroSheet } from "../types";
import DungeonHall from "~/components/DungeonHall.vue";
import HeroSprite from "./HeroSprite.vue";

const props = defineProps<{
  hero: HeroSheet;
  heroCount: number;
  selecting: boolean;
  selectionError?: string;
  createHeroPath: string;
}>();

defineEmits<{ select: []; back: [] }>();

const formattedCreatedAt = computed(() =>
  new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(props.hero.createdAt)),
);
const heroClassLabel = computed(
  () => props.hero.classCode.charAt(0).toUpperCase() + props.hero.classCode.slice(1),
);
const canCreateAnotherHero = computed(() => props.heroCount < HERO_ROSTER_CAPACITY);
</script>

<template>
  <div class="hero-created-confirmation">
    <section class="hero-created-confirmation__content" aria-labelledby="created-title">
      <div class="hero-created-confirmation__summary scroll-pane">
        <DungeonHall class="hero-created-confirmation__portrait" torches>
          <HeroSprite
            :class-code="hero.classCode"
            :appearance="hero.appearance"
            :scale="5"
            animated
            :label="`${hero.name} portrait`"
          />
        </DungeonHall>
        <h1 id="created-title">{{ hero.name }} has joined your heroes</h1>
        <p class="hero-created-confirmation__metadata">
          {{ heroClassLabel }}, created {{ formattedCreatedAt }}. {{ heroCount }} of
          {{ HERO_ROSTER_CAPACITY }} heroes
        </p>
      </div>

      <p v-if="selectionError" class="hero-created-confirmation__error" role="alert">
        {{ selectionError }}
      </p>
      <div class="hero-created-confirmation__actions">
        <UiButton
          :size="ButtonSize.MD"
          :variant="ButtonVariant.PRIMARY"
          :busy="selecting"
          @click="$emit('select')"
          >Select this hero</UiButton
        >
        <UiButton
          :variant="ButtonVariant.SECONDARY"
          :disabled="selecting"
          @click="$emit('back')"
          >Back to Camp</UiButton
        >
        <NuxtLink
          v-if="canCreateAnotherHero"
          class="hero-created-confirmation__create-another"
          :to="createHeroPath"
          replace
          >Create another hero</NuxtLink
        >
        <UiButton
          v-else
          class="hero-created-confirmation__create-another"
          :size="ButtonSize.SM"
          :variant="ButtonVariant.GHOST"
          disabled
          >Create another hero</UiButton
        >
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
.hero-created-confirmation {
  display: grid;
  min-block-size: 0;
  grid-template-rows: minmax(0, 1fr);
  justify-items: center;
  align-items: center;

  &__content {
    display: flex;
    min-block-size: 0;
    max-block-size: 100%;
    width: min(100%, 44rem);
    flex-direction: column;
    gap: clamp(var(--space-2), 1.8dvh, var(--space-4));
    text-align: center;
  }

  &__summary {
    display: grid;
    flex: 0 1 auto;
    justify-items: center;
    gap: var(--space-2);
    padding: var(--pixel);
  }

  &__portrait {
    width: 100%;
    block-size: clamp(4.5rem, 21dvh, 15rem);
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    padding-block-end: clamp(0rem, 2dvh, 2rem);
    box-shadow: var(--frame-success);

    :deep(canvas) {
      max-block-size: 100%;
      object-fit: contain;
    }
  }

  h1 {
    max-width: 100%;
    font-size: clamp(1.5rem, 4vw, var(--font-size-2xl));
    overflow-wrap: anywhere;
  }

  &__metadata {
    color: var(--color-text-muted);
  }

  &__actions {
    display: grid;
    flex: none;
    grid-template-columns: repeat(2, minmax(0, max-content));
    justify-content: center;
    justify-items: center;
    gap: var(--space-2);

    :deep(.ui-button) {
      min-inline-size: 0;
      padding-inline: var(--space-2);
    }
  }

  &__create-another {
    grid-column: 1 / -1;
  }

  &__error {
    color: var(--color-danger);
  }
}
</style>

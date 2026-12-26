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
      </div>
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
    </section>
  </div>
</template>

<style scoped lang="scss">
.hero-created-confirmation {
  display: grid;
  justify-items: center;

  &__content {
    display: grid;
    width: min(100%, 44rem);
    justify-items: center;
    gap: var(--space-4);
    text-align: center;
  }

  &__portrait {
    width: 100%;
    height: 22rem;
    margin-bottom: var(--space-2);
    padding-bottom: 3rem;
    box-shadow: var(--frame-success);
  }

  h1 {
    max-width: 100%;
    font-size: var(--font-size-2xl);
    overflow-wrap: anywhere;
  }

  &__metadata {
    color: var(--color-text-muted);
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-3);
  }

  &__error {
    color: var(--color-danger);
  }
}
</style>

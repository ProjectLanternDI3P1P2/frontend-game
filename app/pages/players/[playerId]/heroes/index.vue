<script setup lang="ts">
import { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";
import { GatewayError } from "~/shared/utils/gateway";
import HeroCollectionCard from "~/features/player/components/HeroCollectionCard.vue";
import HeroCreateTile from "~/features/player/components/HeroCreateTile.vue";
import HeroPortraitPlaceholder from "~/features/player/components/HeroPortraitPlaceholder.vue";
import { usePlayerApi } from "~/features/player/api/playerApi";
import { useHeroEquipment } from "~/features/reward/composables/useHeroEquipment";
import { useHeroProgress } from "~/features/player/composables/useHeroProgress";
import { findSelectedHeroId } from "~/features/player/utils/selectedHero";
import { HERO_ROSTER_CAPACITY, type HeroSummary } from "~/features/player/types";

definePageMeta({ layout: "default" });
useHead({ title: "My heroes" });

const MAX_HEROES = HERO_ROSTER_CAPACITY;
const EMPTY_STATE_PORTRAITS = [
  { id: "warrior", classCode: "warrior" },
  { id: "mage", classCode: "mage" },
  { id: "shaman", classCode: "shaman" },
  { id: "mage-second", classCode: "mage" },
] as const;

const route = useRoute();
const playerId = computed(() => String(route.params.playerId));
const heroes = ref<HeroSummary[]>([]);
const equipped = useHeroEquipment(() => heroes.value.map(({ id }) => id));
const selectedId = ref<string | null>(null);
const { progress, refresh: refreshProgress } = useHeroProgress();
const loading = ref(true);
const error = ref("");

const availableSlots = computed(() => Math.max(MAX_HEROES - heroes.value.length, 0));
const isAtHeroLimit = computed(() => heroes.value.length >= MAX_HEROES);
const createHeroPath = computed(
  () => `/players/${encodeURIComponent(playerId.value)}/heroes/new`,
);

async function load() {
  loading.value = true;
  error.value = "";
  try {
    heroes.value = await usePlayerApi().listHeroes(playerId.value);
    selectedId.value = findSelectedHeroId(heroes.value);
    void refreshProgress(heroes.value.map((hero) => hero.id));
  } catch (cause) {
    error.value =
      cause instanceof GatewayError ? cause.message : "Unable to load heroes.";
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="hero-roster">
    <header class="hero-roster__header">
      <h1>My heroes</h1>
      <div class="hero-roster__header-actions">
        <p class="hero-roster__capacity">
          <strong>{{ heroes.length }}/{{ MAX_HEROES }}</strong>
          heroes
        </p>
        <UiButton v-if="!isAtHeroLimit" :to="createHeroPath">Create a hero</UiButton>
        <UiButton v-else disabled>Create a hero</UiButton>
      </div>
    </header>

    <section
      v-if="error"
      class="hero-roster__message hero-roster__message--error"
      role="alert"
    >
      <p>{{ error }}</p>
      <UiButton :size="ButtonSize.SM" :variant="ButtonVariant.GHOST" @click="load"
        >Retry</UiButton
      >
    </section>

    <section v-else-if="loading" class="hero-roster__message" aria-live="polite">
      Loading heroes…
    </section>

    <section
      v-else-if="!heroes.length"
      class="hero-roster__empty"
      aria-labelledby="empty-title"
    >
      <div class="hero-roster__empty-portraits" aria-hidden="true">
        <HeroPortraitPlaceholder
          v-for="portrait in EMPTY_STATE_PORTRAITS"
          :key="portrait.id"
          :class-code="portrait.classCode"
        />
      </div>
      <h2 id="empty-title">No heroes yet</h2>
      <p>
        Create your first hero: choose a name and a class among Warrior, Shaman or Mage.
      </p>
      <UiButton :to="createHeroPath">Create my first hero</UiButton>
    </section>

    <template v-else>
      <section v-if="isAtHeroLimit" class="hero-roster__limit" aria-live="polite">
        <strong>Limit reached: {{ MAX_HEROES }} of {{ MAX_HEROES }} heroes</strong>
        <span>Your roster is full.</span>
      </section>

      <section class="hero-roster__cards" aria-label="My heroes">
        <HeroCollectionCard
          v-for="hero in heroes"
          :key="hero.id"
          :hero="hero"
          :equipped="equipped[hero.id]"
          :progress="progress[hero.id]"
          :selected="hero.id === selectedId"
          :to="`/players/${encodeURIComponent(playerId)}/heroes/${hero.id}`"
        />
        <HeroCreateTile
          v-if="availableSlots > 0"
          :available-slots="availableSlots"
          :to="createHeroPath"
        />
      </section>

      <p class="hero-roster__hint">
        The selected hero is the one used to create or join a game. A hero in session is
        engaged in an ongoing game.
      </p>
    </template>
  </div>
</template>

<style scoped lang="scss">
.hero-roster {
  display: grid;
  gap: var(--space-5);

  &__header,
  &__header-actions,
  &__message {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3) var(--space-5);
  }

  &__header,
  &__message {
    justify-content: space-between;
  }

  h1 {
    font-size: var(--font-size-2xl);
  }

  &__capacity {
    color: var(--color-text-muted);

    strong {
      color: var(--color-text-highlight);
      font-family: var(--font-family-display);
      font-size: var(--font-size-lg);
      font-weight: var(--font-weight-regular);
    }
  }

  &__message,
  &__limit {
    padding: var(--space-4);
    background: var(--color-surface-raised);
    color: var(--color-text-muted);
  }

  &__message--error {
    box-shadow: var(--frame-danger);
    color: var(--color-text-primary);
  }

  &__limit {
    display: grid;
    gap: var(--space-1);

    strong {
      color: var(--color-text-primary);
    }
  }

  &__cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
    gap: var(--space-5);
  }

  &__hint {
    max-width: 65ch;
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }

  &__empty {
    display: grid;
    justify-items: center;
    gap: var(--space-4);
    padding: var(--space-7) var(--space-5);
    background: var(--color-surface-raised);
    text-align: center;

    > p {
      max-width: 46ch;
      color: var(--color-text-muted);
    }
  }

  &__empty-portraits {
    display: flex;
    gap: var(--space-4);
  }
}

@media (max-width: 36rem) {
  .hero-roster {
    &__header-actions {
      width: 100%;
      justify-content: space-between;
    }

    &__cards {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-4);
    }
  }
}
</style>

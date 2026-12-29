<script setup lang="ts">
import { ButtonType } from "~/shared/ui/UiButton.vue";
import { GatewayError } from "~/shared/utils/gateway";
import { createIdempotencyKey } from "~/shared/utils/idempotency";
import { usePlayerApi } from "~/features/player/api/playerApi";
import { useHeroes } from "~/features/player/composables/useHeroes";
import HeroClassSelectionCard from "~/features/player/components/HeroClassSelectionCard.vue";
import HeroCreationPreview from "~/features/player/components/HeroCreationPreview.vue";
import HeroAppearancePicker from "~/features/player/components/HeroAppearancePicker.vue";
import {
  DEFAULT_HERO_APPEARANCE,
  type HeroAppearance,
} from "~/features/player/appearance";
import PlayerValidatedInput from "~/features/player/components/PlayerValidatedInput.vue";
import { HERO_NAME_RULES } from "~/features/player/utils/heroName";
import { HERO_ROSTER_CAPACITY } from "~/features/player/types";
import { useCampNavigation } from "~/features/player/composables/useCampNavigation";
import type { HeroClassCode, HeroClassOption } from "~/features/player/types";

definePageMeta({ layout: "default" });
useHead({ title: "Create a hero" });

const MAX_HEROES = HERO_ROSTER_CAPACITY;

const route = useRoute();
const router = useRouter();
const { backToCamp } = useCampNavigation();
const playerId = computed(() => String(route.params.playerId));
const { heroes, load: loadHeroes } = useHeroes();
const heroClasses = ref<HeroClassOption[]>([]);
const name = ref("");
const classCode = ref<HeroClassCode | null>(null);
const appearance = ref<HeroAppearance>({ ...DEFAULT_HERO_APPEARANCE });
const nameValid = ref(false);
const nameServerError = ref("");
const error = ref("");
const loading = ref(true);
const submitting = ref(false);
const nameField = useTemplateRef<{ validate: () => boolean }>("nameField");
let idempotencyKey: string | null = null;

const selectedClass = computed(
  () =>
    heroClasses.value.find((heroClass) => heroClass.code === classCode.value) ?? null,
);
const isAtHeroLimit = computed(() => heroes.value.length >= HERO_ROSTER_CAPACITY);
const projectedHeroCount = computed(() =>
  Math.min(heroes.value.length + 1, HERO_ROSTER_CAPACITY),
);
const heroesPath = computed(
  () => `/players/${encodeURIComponent(playerId.value)}/heroes`,
);
const canSubmit = computed(
  () =>
    !loading.value &&
    !isAtHeroLimit.value &&
    nameValid.value &&
    selectedClass.value !== null,
);

async function load() {
  loading.value = true;
  error.value = "";
  try {
    const [loadedClasses] = await Promise.all([
      usePlayerApi().listHeroClasses(),
      loadHeroes(),
    ]);
    heroClasses.value = loadedClasses;
    classCode.value = loadedClasses[0]?.code ?? null;
  } catch (cause) {
    error.value =
      cause instanceof GatewayError
        ? cause.message
        : "Unable to prepare hero creation.";
  } finally {
    loading.value = false;
  }
}

function updateName(value: string) {
  name.value = value;
  nameServerError.value = "";
}

function updateAppearance(value: HeroAppearance) {
  appearance.value = value;
  // A new look is a new request: never replay a key recorded with another appearance.
  idempotencyKey = null;
}

function validationMessage(cause: GatewayError): string | null {
  const errors = cause.details as { errors?: Record<string, string[]> } | undefined;
  return errors?.errors?.name?.[0] ?? null;
}

async function submit() {
  error.value = "";
  if (!nameField.value?.validate() || !canSubmit.value || !classCode.value) return;

  submitting.value = true;
  idempotencyKey ??= createIdempotencyKey();
  try {
    const hero = await usePlayerApi().createHero(playerId.value, {
      name: name.value.trim(),
      classCode: classCode.value,
      idempotencyKey,
      appearance: appearance.value,
    });
    await router.replace(`${heroesPath.value}/${encodeURIComponent(hero.id)}/created`);
  } catch (cause) {
    if (cause instanceof GatewayError) {
      nameServerError.value = validationMessage(cause) ?? "";
      error.value = nameServerError.value
        ? "Correct the highlighted field."
        : cause.message;
    } else {
      error.value = "Unable to create this hero.";
    }
  } finally {
    submitting.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="hero-creation">
    <header class="hero-creation__header">
      <h1>Create a hero</h1>
      <p class="hero-creation__capacity">
        Hero {{ projectedHeroCount }} of {{ MAX_HEROES }}
      </p>
    </header>

    <p v-if="error" class="hero-creation__error" role="alert">{{ error }}</p>
    <p v-else-if="loading" class="hero-creation__loading" aria-live="polite">
      Preparing your hero…
    </p>
    <section v-else-if="isAtHeroLimit" class="hero-creation__limit" aria-live="polite">
      <p>Your roster already contains {{ MAX_HEROES }} heroes.</p>
      <UiButton @click="backToCamp">Back to Camp</UiButton>
    </section>

    <div v-else class="hero-creation__grid">
      <form
        class="hero-creation__form scroll-pane"
        aria-label="Hero customization"
        @submit.prevent="submit"
      >
        <fieldset>
          <legend>Name</legend>
          <PlayerValidatedInput
            id="hero-name"
            ref="nameField"
            :model-value="name"
            label="Hero name"
            :rules="HERO_NAME_RULES"
            hint="3 to 24 letters, spaces and hyphens allowed."
            :server-error="nameServerError"
            placeholder="Select a name"
            :max-length="24"
            required
            @update:model-value="updateName"
            @validity-change="nameValid = $event"
          />
        </fieldset>

        <fieldset>
          <legend>Class</legend>
          <div class="hero-creation__classes" role="radiogroup" aria-label="Hero class">
            <HeroClassSelectionCard
              v-for="heroClass in heroClasses"
              :key="heroClass.code"
              :hero-class="heroClass"
              :selected="classCode === heroClass.code"
              :appearance="appearance"
              @select="classCode = heroClass.code"
            />
          </div>
        </fieldset>

        <fieldset>
          <legend>Appearance</legend>
          <HeroAppearancePicker
            :model-value="appearance"
            :class-code="classCode"
            @update:model-value="updateAppearance"
          />
        </fieldset>

        <button class="visually-hidden" :type="ButtonType.SUBMIT">Confirm</button>
      </form>

      <HeroCreationPreview
        :name="name"
        :hero-class="selectedClass"
        :appearance="appearance"
        :can-confirm="canSubmit"
        :busy="submitting"
        @cancel="backToCamp"
        @confirm="submit"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.hero-creation {
  display: flex;
  min-block-size: 0;
  min-inline-size: 0;
  flex-direction: column;
  gap: clamp(var(--space-2), 1.6dvh, var(--space-4));
  padding: var(--pixel);

  &__header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2) var(--space-5);
  }

  h1 {
    font-size: var(--font-size-2xl);
  }

  &__capacity {
    color: var(--color-text-muted);
  }

  &__error,
  &__loading,
  &__limit {
    padding: var(--space-4);
    background: var(--color-surface-raised);
  }

  &__loading {
    color: var(--color-text-muted);
  }

  &__error {
    box-shadow: var(--frame-danger);
  }

  &__limit {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
  }

  &__grid {
    display: grid;
    flex: 1;
    min-block-size: 0;
    grid-template-rows: minmax(0, 1fr) auto;
    gap: clamp(var(--space-2), 2dvh, var(--space-5));

    @include bp.from("md") {
      grid-template-columns: minmax(0, 1fr) minmax(14rem, 0.53fr);
      grid-template-rows: minmax(0, 1fr);
    }

    @media (min-width: 36rem) and (max-height: 32rem) {
      grid-template-columns: minmax(0, 1fr) minmax(12rem, 0.55fr);
      grid-template-rows: minmax(0, 1fr);
    }
  }

  &__form {
    display: grid;
    align-content: start;
    gap: var(--space-6);
    padding: var(--space-2) var(--space-3);
  }

  fieldset {
    display: grid;
    min-width: 0;
    gap: var(--space-4);
    margin: 0;
    border: 0;
    padding: 0;
  }

  legend {
    margin-bottom: var(--space-3);
    padding: 0;
    font-family: var(--font-family-display);
    font-size: var(--font-size-xl);
    line-height: 1.1;
  }

  &__classes {
    display: grid;
    gap: var(--space-4);

    @include bp.from("md") {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
}
</style>

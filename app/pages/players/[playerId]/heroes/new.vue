<script setup lang="ts">
import { ButtonType } from "~/shared/ui/UiButton.vue";
import { GatewayError } from "~/shared/utils/gateway";
import { createIdempotencyKey } from "~/shared/utils/idempotency";
import { usePlayerApi } from "~/features/player/api/playerApi";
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
import { playReturnPath } from "~/features/player/lobbyClosure";
import type {
  HeroClassCode,
  HeroClassOption,
  HeroSummary,
} from "~/features/player/types";

definePageMeta({ layout: "default" });

const MAX_HEROES = HERO_ROSTER_CAPACITY;

const route = useRoute();
const router = useRouter();
const playerId = computed(() => String(route.params.playerId));
const heroes = ref<HeroSummary[]>([]);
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
const fromPlay = computed(() => route.query.from === "play");
const returnPath = computed(() =>
  fromPlay.value
    ? playReturnPath(route.query.returnTo, route.query.mode)
    : heroesPath.value,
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
    const [loadedHeroes, loadedClasses] = await Promise.all([
      usePlayerApi().listHeroes(playerId.value),
      usePlayerApi().listHeroClasses(),
    ]);
    heroes.value = loadedHeroes;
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

function cancel() {
  if (router.options.history.state.back === returnPath.value) router.back();
  else void router.replace(returnPath.value);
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
    await router.replace({
      path: `${heroesPath.value}/${encodeURIComponent(hero.id)}/created`,
      query: fromPlay.value
        ? { from: "play", mode: route.query.mode, returnTo: route.query.returnTo }
        : undefined,
    });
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
      <UiButton :to="returnPath">{{
        fromPlay ? "Back to Camp" : "My heroes"
      }}</UiButton>
    </section>

    <div v-else class="hero-creation__grid">
      <form class="hero-creation__form" @submit.prevent="submit">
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
        @cancel="cancel"
        @confirm="submit"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.hero-creation {
  display: grid;
  gap: var(--space-5);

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
    gap: var(--space-6);

    @include bp.from("lg") {
      grid-template-columns: minmax(0, 1fr) 22rem;
      align-items: start;
    }
  }

  &__form {
    display: grid;
    gap: var(--space-6);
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

<script setup lang="ts">
import { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";
import { usePlayerApi } from "~/features/player/api/playerApi";
import {
  PlayerHubClient,
  PlayerHubError,
  playerHubUrl,
} from "~/features/player/api/playerHub";
import ActiveSessionNotice from "~/features/player/components/ActiveSessionNotice.vue";
import DungeonHall from "~/components/DungeonHall.vue";
import EquippedHero from "~/features/reward/components/EquippedHero.vue";
import { useHeroEquipment } from "~/features/reward/composables/useHeroEquipment";
import HeroSelectionModal from "~/features/player/components/HeroSelectionModal.vue";
import NewGamePlusBadge from "~/features/player/components/NewGamePlusBadge.vue";
import { useActiveSessionResume } from "~/features/player/composables/useActiveSessionResume";
import type { HeroSummary } from "~/features/player/types";
import { formatSeed, missingSeedCharacters, seedError } from "~/features/dungeon/seed";
import { createIdempotencyKey } from "~/shared/utils/idempotency";
import { findSelectedHeroId } from "~/features/player/utils/selectedHero";

definePageMeta({ layout: "default" });
useHead({ title: "Lobby" });

const route = useRoute();
const router = useRouter();
const config = useRuntimeConfig();
const playerId = computed(() => String(route.params.playerId || "me"));
const heroes = ref<HeroSummary[]>([]);
const selectedId = ref<string | null>(null);
const loading = ref(true);
const creating = ref(false);
const joining = ref(false);
const inviteCode = ref("");
const selectingHero = ref(false);
const heroPickerOpen = ref(false);
const error = ref("");
const replaySeed = ref(
  formatSeed(typeof route.query.seed === "string" ? route.query.seed : ""),
);
let hub: PlayerHubClient | null = null;
function playerHub(): PlayerHubClient {
  hub ??= new PlayerHubClient(
    playerHubUrl(config.public.apiGatewayUrl),
    () => undefined,
  );
  return hub;
}
const { activeSessionId, resuming, resumeError, capture, clear, resume } =
  useActiveSessionResume(playerId, {
    getSessionSnapshot: (sessionId) => playerHub().getSessionSnapshot(sessionId),
    navigate: (path) => router.push(path),
  });
const selectedHero = computed(
  () => heroes.value.find((hero) => hero.id === selectedId.value) ?? null,
);
const equipped = useHeroEquipment(() =>
  selectedHero.value ? [selectedHero.value.id] : [],
);
const isJoinScreen = computed(() => route.path === "/players/play");
const replaySeedInvalid = computed(() => seedError(replaySeed.value));
const replaySeedMissing = computed(() => missingSeedCharacters(replaySeed.value));
const hasValidReplaySeed = computed(
  () => !replaySeedInvalid.value && replaySeedMissing.value === 0,
);
const canCreateLobby = computed(
  () =>
    Boolean(selectedHero.value) &&
    !selectedHero.value?.isEngagedInActiveSession &&
    (!replaySeed.value || hasValidReplaySeed.value),
);

function typeReplaySeed(event: Event): void {
  const input = event.target as HTMLInputElement;
  input.value = replaySeed.value = formatSeed(input.value);
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    heroes.value = await usePlayerApi().listHeroes(playerId.value);
    selectedId.value = findSelectedHeroId(heroes.value);
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "Unable to load heroes.";
  } finally {
    loading.value = false;
  }
}

async function createLobby(): Promise<void> {
  const hero = selectedHero.value;
  if (!hero || !canCreateLobby.value) return;
  creating.value = true;
  error.value = "";
  clear();
  try {
    const session = await playerHub().createSoloLobby({
      commandId: createIdempotencyKey(),
      heroId: hero.id,
      dungeonSeed: replaySeed.value || undefined,
    });
    await router.push(
      `/players/${encodeURIComponent(playerId.value)}/play/lobbies/${session.sessionId}`,
    );
  } catch (cause) {
    if (capture(cause)) return;
    error.value =
      cause instanceof PlayerHubError ? cause.message : "Unable to create the lobby.";
  } finally {
    creating.value = false;
  }
}

async function joinLobby(): Promise<void> {
  const hero = selectedHero.value;
  const code = inviteCode.value.trim().toUpperCase();
  if (
    joining.value ||
    creating.value ||
    !hero ||
    hero.isEngagedInActiveSession ||
    !code
  )
    return;
  joining.value = true;
  error.value = "";
  clear();
  try {
    const session = await playerHub().joinLobby({
      commandId: createIdempotencyKey(),
      inviteCode: code,
      heroId: hero.id,
    });
    await router.push(
      `/players/${encodeURIComponent(playerId.value)}/play/lobbies/${session.sessionId}`,
    );
  } catch (cause) {
    if (capture(cause)) return;
    error.value =
      cause instanceof PlayerHubError ? cause.message : "Unable to join the lobby.";
  } finally {
    joining.value = false;
  }
}

async function selectHero(hero: HeroSummary): Promise<void> {
  if (hero.isEngagedInActiveSession) return;
  selectingHero.value = true;
  error.value = "";
  try {
    await usePlayerApi().selectHero(playerId.value, hero.id);
    selectedId.value = hero.id;
    heroPickerOpen.value = false;
  } catch (cause) {
    error.value =
      cause instanceof Error ? cause.message : "Unable to select this hero.";
  } finally {
    selectingHero.value = false;
  }
}

onMounted(load);
onBeforeUnmount(() => void hub?.disconnect());
</script>

<template>
  <div>
    <NuxtPage v-if="!isJoinScreen" />
    <div v-else class="join-game">
      <h1>Join a game</h1>
      <ActiveSessionNotice
        v-if="activeSessionId"
        class="join-game__resume"
        :resuming="resuming"
        :error="resumeError"
        @resume="resume"
        @dismiss="clear"
      />
      <p v-if="error" class="join-game__notice" role="alert">{{ error }}</p>
      <p v-else-if="loading" class="join-game__notice">Loading your heroes…</p>
      <div v-else class="join-game__layout">
        <aside class="join-game__hero" aria-label="Selected hero">
          <DungeonHall class="join-game__hall" torches>
            <EquippedHero
              v-if="selectedHero"
              :class-code="selectedHero.classCode"
              :appearance="selectedHero.appearance"
              :equipped="equipped[selectedHero.id]"
              :scale="5"
              animated
              :label="`${selectedHero.name} portrait`"
            />
          </DungeonHall>
          <div class="join-game__identity">
            <template v-if="selectedHero">
              <div>
                <h2>{{ selectedHero.name }}</h2>
                <p>
                  <span class="join-game__class">{{ selectedHero.classCode }}</span>
                  level {{ selectedHero.level }}
                  <NewGamePlusBadge :dungeon-level="selectedHero.dungeonLevel" />
                </p>
              </div>
              <div class="join-game__hero-actions">
                <UiButton
                  v-if="selectedHero.activeSession"
                  :size="ButtonSize.SM"
                  :busy="resuming"
                  @click="resume(selectedHero.activeSession.id)"
                >
                  Resume game
                </UiButton>
                <UiButton
                  :size="ButtonSize.SM"
                  :variant="ButtonVariant.GHOST"
                  @click="heroPickerOpen = true"
                  >Change hero</UiButton
                >
              </div>
            </template>
            <template v-else>
              <div>
                <h2>No hero selected</h2>
                <p>Select a hero before creating a lobby.</p>
              </div>
              <UiButton :size="ButtonSize.SM" @click="heroPickerOpen = true"
                >Choose a hero</UiButton
              >
            </template>
          </div>
        </aside>
        <section class="join-game__content" aria-label="Lobby actions">
          <article class="join-game__card">
            <h2>Create a lobby</h2>
            <p>Prepare your hero, then start the run when you are ready.</p>
            <label class="join-game__seed" for="dungeon-seed">
              <span class="join-game__seed-label">Dungeon code (optional)</span>
              <span class="join-game__seed-help"
                >Type one to replay the exact same rooms. Leave it empty for a new
                dungeon.</span
              >
              <input
                id="dungeon-seed"
                :value="replaySeed"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
                placeholder="0KX4-M2T9-QZ7PA"
                :aria-invalid="Boolean(replaySeedInvalid)"
                :aria-describedby="replaySeed ? 'dungeon-seed-hint' : undefined"
                @input="typeReplaySeed"
              />
              <span
                v-if="replaySeed"
                id="dungeon-seed-hint"
                :class="{ 'join-game__seed-hint--error': replaySeedInvalid }"
              >
                {{
                  replaySeedInvalid ??
                  (hasValidReplaySeed
                    ? "Ready to replay."
                    : `${replaySeedMissing} more character${replaySeedMissing === 1 ? "" : "s"}.`)
                }}
              </span>
            </label>
            <UiButton
              :size="ButtonSize.LG"
              :busy="creating"
              :disabled="!canCreateLobby"
              data-cy="create-lobby"
              @click="createLobby"
              >{{ creating ? "Creating…" : "Create lobby" }}</UiButton
            >
          </article>
          <article class="join-game__card">
            <h2>Join a lobby</h2>
            <p>Enter the code your friend shares, up to four players per game.</p>
            <label class="join-game__seed" for="invite-code">
              <span class="join-game__seed-label">Lobby code</span>
              <input
                id="invite-code"
                v-model="inviteCode"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
                placeholder="ABC123"
                @keydown.enter="joinLobby"
              />
            </label>
            <UiButton
              :size="ButtonSize.SM"
              :variant="ButtonVariant.PRIMARY"
              :busy="joining"
              :disabled="
                !selectedHero ||
                selectedHero.isEngagedInActiveSession ||
                !inviteCode.trim()
              "
              @click="joinLobby"
              >{{ joining ? "Joining…" : "Join lobby" }}</UiButton
            >
          </article>
        </section>
      </div>
    </div>
    <HeroSelectionModal
      v-model="heroPickerOpen"
      :heroes="heroes"
      :selected-hero-id="selectedId"
      :busy="selectingHero"
      @select="selectHero"
    />
  </div>
</template>

<style scoped lang="scss">
.join-game {
  display: grid;
  gap: var(--space-5);

  h1 {
    font-size: var(--font-size-2xl);
  }

  &__notice {
    color: var(--color-text-muted);

    &[role="alert"] {
      padding: var(--space-4);
      background: var(--color-surface-raised);
      box-shadow: var(--frame-danger);
      color: var(--color-text-primary);
    }
  }

  &__layout {
    display: grid;
    gap: var(--space-6);

    @include bp.from("lg") {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      align-items: start;
    }
  }

  &__hero {
    background: var(--color-surface-raised);
    box-shadow: var(--frame-subtle);
  }

  &__hall {
    height: 22rem;
    padding-bottom: 3rem;
  }

  &__identity {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3) var(--space-5);
    padding: var(--space-4) var(--space-5);

    > :first-child {
      min-width: 0;
    }

    h2 {
      overflow-wrap: anywhere;
    }

    p {
      color: var(--color-text-muted);
    }
  }

  &__hero-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  &__class {
    text-transform: capitalize;
  }

  &__content {
    display: grid;
    gap: var(--space-6);
  }

  &__card {
    display: grid;
    justify-items: start;
    gap: var(--space-4);

    p {
      max-width: 52ch;
      color: var(--color-text-muted);
    }

    &--empty {
      gap: var(--space-2);
      border-top: var(--pixel) solid var(--color-border-subtle);
      padding-top: var(--space-5);
    }
  }

  &__seed {
    display: grid;
    width: 100%;
    gap: var(--space-2);
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);

    input {
      min-block-size: 3.25rem;
      max-width: 22rem;
      margin: var(--pixel);
      border: 0;
      padding-inline: var(--space-4);
      background: var(--color-surface-sunken);
      box-shadow: var(--frame-strong);
      color: var(--color-text-primary);
      font-family: var(--font-family-display);
      font-size: var(--font-size-lg);
      text-transform: uppercase;

      &:focus-visible {
        box-shadow: var(--frame-accent);
        outline: none;
      }

      &::placeholder {
        color: var(--color-border-strong);
        opacity: 1;
      }
    }
  }

  &__seed-label {
    color: var(--color-text-primary);
    font-size: var(--font-size-md);
    font-weight: var(--font-weight-medium);
  }

  &__seed-hint--error {
    color: var(--color-danger);
  }
}
</style>

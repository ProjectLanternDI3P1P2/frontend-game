<script setup lang="ts">
/**
 * The fight screen. Client-rendered (ADR-FE-004): see routeRules.
 * Composes the combat feature; holds no rule of its own.
 */
import CombatCommandPanel from "~/features/combat/components/CombatCommandPanel.vue";
import CombatScene from "~/features/combat/components/CombatScene.vue";
import CombatTurnOrder from "~/features/combat/components/CombatTurnOrder.vue";
import { outcomeTitle } from "~/features/combat/combatRules";
import { useCombatSounds } from "~/features/combat/combatSounds";
import { useCombat } from "~/features/combat/composables/useCombat";
import { useMotionPreference } from "~/features/combat/composables/useMotionPreference";
import { useHeroes } from "~/features/player/composables/useHeroes";
import HeroXpBar from "~/features/player/components/HeroXpBar.vue";
import { useHeroProgress } from "~/features/player/composables/useHeroProgress";
import { PLAY_PATH } from "~/features/player/lobbyClosure";
import { onBeforeUnmount } from "vue";
import AudioMuteToggle from "~/shared/audio/AudioMuteToggle.vue";
import { useAudio } from "~/shared/audio/useAudio";
import UiPixelIcon from "~/shared/ui/UiPixelIcon.vue";

definePageMeta({ layout: "game" });
useHead({ title: "Fight" });

const route = useRoute();
const router = useRouter();
/** Null until Player answers: the only hero of a fight is then taken for the player's own. */
const ownHeroIds = ref<string[] | null>(null);
const { heroes, load: loadHeroes } = useHeroes();
const combat = useCombat(
  String(route.params.fightId),
  (id) => ownHeroIds.value?.includes(id) ?? heroIds.value.length === 1,
);
const {
  fight,
  gauges,
  status,
  errorMessage,
  step,
  log,
  announcement,
  busy,
  stage,
  shownTurnId,
  hero,
  targets,
  isOver,
  secondsLeft,
} = combat;

/**
 * Combat identifies the dungeon in its snapshot. The history entry records the fight
 * just left, so a delayed Dungeon update cannot send the player back into it.
 */
const continueTo = computed(() => {
  if (!fight.value?.dungeonRunId) return PLAY_PATH;
  const playerId = router.options.history.state.lanternDungeonPlayer;
  return {
    path: `/dungeon/${encodeURIComponent(fight.value.dungeonRunId)}`,
    query: { playerId: typeof playerId === "string" ? playerId : undefined },
    state: { lanternFinishedCombat: fight.value.fightId },
  };
});

/** The hero of this player was knocked out earlier in the run: they only watch. */
const isSpectator = computed(
  () =>
    ownHeroIds.value !== null &&
    heroIds.value.every((id) => !ownHeroIds.value!.includes(id)),
);

const targetIds = computed(() => targets.value.map((c) => c.combatantId));
const { reduced: reducedMotion, toggle: toggleMotion } = useMotionPreference();

// --- XP of the party -------------------------------------------------------------------------

const { progress, isLate, refresh, followCombat } = useHeroProgress();
const heroIds = computed(() => fight.value?.heroes.map((h) => h.externalId) ?? []);
watch(status, (value) => {
  if (value !== "ready" || isOver.value) return;
  void refresh(heroIds.value);
  void loadOwners();
});

async function loadOwners() {
  try {
    await loadHeroes();
    ownHeroIds.value = heroes.value.map((hero) => hero.id);
  } catch {
    if (heroIds.value.length > 1)
      errorMessage.value = "Could not identify your hero. Reload to try again.";
  }
}

/** What the won fight gave to each hero; null until Leaderboard has credited it. */
const xpGains = computed(() =>
  (fight.value?.heroes ?? []).map(({ externalId, name }) => {
    const xp = progress.value[externalId];
    const gained = xp?.lastCombatId === fight.value?.fightId ? xp?.lastCombatXp : null;
    // More XP won than the level now holds: the fight crossed its threshold.
    const isLevelUp = Boolean(gained && gained > xp!.xpIntoLevel);
    return { externalId, name, xp, gained, isLevelUp };
  }),
);

/** The end-of-fight dialog takes the focus, on its only way out. */
const continueLink = ref<{ $el: HTMLElement } | null>(null);
const showOutcome = computed(() => isOver.value && !busy.value);
watch(
  showOutcome,
  async (shown) => {
    if (!shown) return;
    if (fight.value?.status === "Victory")
      void followCombat(fight.value.fightId, heroIds.value);
    await nextTick();
    continueLink.value?.$el.focus();
  },
  { flush: "post" },
);

// --- Sound of the turn ------------------------------------------------------------------------

const sounds = useCombatSounds();
// The player's hero gets the hand: a chime, so that a player who looked away comes back.
watch(
  () => hero.value?.combatantId,
  (id, previous) => id && id !== previous && sounds.play("yourTurn"),
);
// The last seconds of a turn tick.
watch(secondsLeft, (left, previous) => {
  if (hero.value && left !== null && previous !== null && left < previous && left <= 5)
    sounds.play("tick");
});
watch(showOutcome, (shown) => {
  if (shown) sounds.play(fight.value?.status === "Victory" ? "victory" : "defeat");
});

// M mutes, as in the dungeon.
const audio = useAudio();
function onKeydown(event: KeyboardEvent): void {
  if (event.code !== "KeyM" || event.ctrlKey || event.altKey || event.metaKey) return;
  if ((event.target as HTMLElement | null)?.closest("input, textarea")) return;
  audio.toggleMuted();
}
onMounted(() => window.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));

onMounted(() => combat.start());
</script>

<template>
  <div class="combat-page" :class="{ 'combat-motion--reduced': reducedMotion }">
    <p v-if="status === 'loading'" class="combat-page__status">Entering the fight…</p>

    <p v-else-if="status === 'error'" class="combat-page__status" role="alert">
      The fight could not be loaded: {{ errorMessage }}
      <NuxtLink :to="PLAY_PATH" replace>Back to Camp</NuxtLink>
    </p>

    <template v-else-if="fight">
      <CombatScene
        :fight="fight"
        :gauges="gauges"
        :stage="stage"
        :shown-turn-id="shownTurnId"
        :awaiting-command="hero !== undefined"
        :target-ids="targetIds"
        @pick="combat.pickTarget"
      />

      <header class="combat-page__hud">
        <p class="combat-page__where">
          <span>Floor {{ fight.floor }}</span>
          <span class="combat-page__round">Round {{ fight.round }}</span>
        </p>
        <span
          v-if="fight.encounter !== 'Ordinary'"
          class="combat-page__badge combat-page__boss"
        >
          {{ fight.encounter === "Boss" ? "Boss" : "Sub-boss" }}
        </span>
        <span v-if="isSpectator" class="combat-page__badge">Spectating</span>
        <div class="combat-page__toggles">
          <button
            type="button"
            class="combat-page__motion"
            :aria-pressed="!reducedMotion"
            :title="`Animations: ${reducedMotion ? 'reduced' : 'full'}`"
            @click="toggleMotion"
          >
            <UiPixelIcon name="sparkle" />
            <span class="combat-page__toggle-label"
              >Animations: {{ reducedMotion ? "reduced" : "full" }}</span
            >
          </button>
          <AudioMuteToggle class="combat-page__sound" title="Mute sound (M)" />
        </div>
      </header>

      <CombatTurnOrder
        v-if="fight.status === 'Active'"
        class="combat-page__turns"
        :fight="fight"
        :shown-turn-id="shownTurnId"
      />

      <div class="combat-page__panel">
        <p v-if="errorMessage" class="combat-page__error" role="alert">
          {{ errorMessage }}
        </p>
        <CombatCommandPanel
          :fight="fight"
          :gauges="gauges"
          :progress="progress"
          :hero="hero"
          :shown-turn-id="shownTurnId"
          :step="step"
          :busy="busy"
          :log="log"
          :seconds-left="secondsLeft"
          @fight="combat.openFight"
          @items="combat.openItems"
          @back="combat.back"
          @attack="combat.attack"
          @ability="combat.useAbility"
          @item="combat.useItem"
          @defend="combat.defend"
          @pass="combat.pass"
        />
      </div>

      <dialog
        v-if="showOutcome"
        open
        class="combat-page__outcome"
        aria-modal="true"
        aria-labelledby="combat-outcome"
      >
        <div
          class="combat-page__outcome-card"
          :class="'combat-page__outcome-card--' + fight.status.toLowerCase()"
        >
          <h1 id="combat-outcome">{{ outcomeTitle(fight.status) }}</h1>
          <p>
            {{ fight.heroes.filter((h) => !h.isKnockedOut).length }} /
            {{ fight.heroes.length }} heroes standing after {{ fight.round }} rounds.
          </p>
          <div
            v-if="fight.status === 'Victory'"
            class="combat-page__xp"
            aria-live="polite"
          >
            <div v-for="gain in xpGains" :key="gain.externalId">
              <template v-if="gain.xp || isLate">
                <p>
                  <strong>{{ gain.name }}</strong>
                  <template v-if="gain.gained"> +{{ gain.gained }} XP</template>
                  <template v-else-if="isLate"> XP on its way…</template>
                  <strong v-if="gain.isLevelUp"> Level up!</strong>
                </p>
                <HeroXpBar v-if="gain.xp" :progress="gain.xp" compact />
              </template>
            </div>
          </div>
          <NuxtLink
            ref="continueLink"
            :to="continueTo"
            class="combat-page__continue"
            replace
          >
            Continue
          </NuxtLink>
        </div>
      </dialog>

      <p class="visually-hidden" aria-live="polite">{{ announcement }}</p>
    </template>
  </div>
</template>

<style scoped lang="scss">
/* In-game HUD panels, bottom commands and the outcome dialog. */
%hud-panel {
  background-color: color-mix(in srgb, var(--color-surface-base) 90%, transparent);
  box-shadow: var(--frame-strong), var(--shadow-md);
}

.combat-page {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background-color: #000f0d;

  &__status {
    position: absolute;
    top: 50%;
    left: 50%;
    margin: 0;
    translate: -50% -50%;
    color: var(--color-text-muted);
    font-family: var(--font-family-display);
    font-size: var(--font-size-lg);
    text-align: center;
  }

  &__hud {
    @extend %hud-panel;

    position: absolute;
    z-index: var(--z-overlay);
    top: calc(var(--space-2) + var(--pixel));
    left: calc(var(--space-2) + var(--pixel));
    right: calc(var(--space-2) + var(--pixel));
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);

    @include bp.from("md") {
      top: calc(var(--space-4) + var(--pixel));
      left: calc(var(--space-4) + var(--pixel));
      right: auto;
      padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
    }
  }

  &__where {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
    margin: 0;
    font-family: var(--font-family-display);
    font-size: 1.375rem;
    line-height: 1;
    white-space: nowrap;
  }

  &__round {
    color: var(--color-text-highlight);
  }

  &__badge {
    padding: 0 var(--space-2);
    background: var(--color-surface-sunken);
    box-shadow: var(--frame-subtle);
    color: var(--color-text-muted);
    font-family: var(--font-family-display);
    font-size: 1.125rem;
    line-height: 1.3;
  }

  &__boss {
    background: var(--color-danger-strong);
    box-shadow: var(--frame-danger);
    color: var(--color-text-primary);
  }

  &__toggles {
    display: flex;
    gap: var(--space-2);
    margin-inline-start: auto;
  }

  /* The keys show icons and retain labels for tooltips and assistive technology. */
  &__motion,
  &__toggles &__sound {
    display: inline-grid;
    place-items: center;
    inline-size: 2.75rem;
    min-block-size: 2.75rem;
    margin: var(--pixel);
    padding: 0;
    border: 0;
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong);
    color: var(--color-text-primary);
    cursor: pointer;

    &:hover {
      box-shadow: var(--frame-accent);
      color: var(--color-text-highlight);
    }

    &[aria-pressed="false"] {
      color: var(--color-text-muted);
    }
  }

  /* Pressed means muted for the sound and full animations for the motion key. */
  &__toggles &__sound[aria-pressed="false"] {
    color: var(--color-text-primary);
  }

  /* Center the visible icon independently of its label. */
  &__toggle-label,
  &__toggles :deep(.ui-button__label) {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* Top right on desktop, below the HUD on mobile. Large parties can scroll. */
  &__turns {
    position: absolute;
    z-index: var(--z-overlay);
    top: 4.5rem;
    left: var(--space-2);
    max-inline-size: calc(100% - 2 * var(--space-2));
    overflow-x: auto;

    @include bp.from("md") {
      top: calc(var(--space-4) + var(--pixel));
      right: calc(var(--space-4) + var(--pixel));
      left: auto;
      max-inline-size: 50%;
    }
  }

  &__panel {
    position: absolute;
    z-index: var(--z-overlay);
    left: 50%;
    bottom: var(--space-2);
    translate: -50% 0;
    inline-size: calc(100% - 2 * var(--space-2));
    max-block-size: calc(100% - 9rem);
    overflow-y: auto;

    @include bp.from("md") {
      bottom: var(--space-4);
      inline-size: min(60rem, calc(100% - 2 * var(--space-4)));
    }
  }

  &__error {
    margin: var(--pixel) var(--pixel) var(--space-3);
    padding: var(--space-2) var(--space-3);
    background: color-mix(in srgb, var(--color-surface-base) 92%, transparent);
    box-shadow: var(--frame-danger);
    color: var(--color-danger);
    font-size: var(--font-size-sm);
  }

  &__outcome {
    position: absolute;
    z-index: calc(var(--z-overlay) + 1);
    inset: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr);
    place-items: safe center;
    box-sizing: border-box;
    inline-size: 100%;
    block-size: 100%;
    max-inline-size: none;
    max-block-size: none;
    margin: 0;
    padding: var(--space-4);
    border: 0;
    color: inherit;
    background: rgb(16 13 20 / 68%);
  }

  /* Match the raised panel and frame of UiModal. */
  &__outcome-card {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    align-items: center;
    inline-size: min(28rem, 100%);
    max-block-size: 100%;
    min-block-size: 0;
    overflow: auto;
    overscroll-behavior: contain;
    padding: clamp(var(--space-3), 4dvh, var(--space-6)) var(--space-5);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong), var(--shadow-lg);
    color: var(--color-text-primary);
    text-align: center;

    @include bp.motion-safe {
      animation: combat-outcome-in 420ms var(--easing-standard);
    }

    h1 {
      margin: 0;
      font-size: var(--font-size-2xl);
    }

    p {
      margin: 0;
      color: var(--color-text-muted);
    }

    &--victory {
      box-shadow: var(--frame-accent), var(--shadow-lg);

      h1 {
        color: var(--color-text-highlight);
      }
    }

    &--defeat {
      box-shadow: var(--frame-danger), var(--shadow-lg);

      h1 {
        color: var(--color-danger);
      }
    }
  }

  &__xp {
    display: grid;
    min-block-size: 0;
    overflow: auto;
    overscroll-behavior: contain;
    gap: var(--space-3);
    inline-size: 100%;
    padding-block-start: var(--space-4);
    border-block-start: var(--pixel) solid var(--color-border-subtle);
    text-align: start;

    p {
      color: var(--color-text-primary);
    }

    strong {
      font-family: var(--font-family-display);
      font-size: 1.25rem;
      font-weight: var(--font-weight-regular);
    }

    :deep(progress) {
      height: calc(2 * var(--pixel));
      margin: var(--pixel);
      background-color: var(--color-surface-sunken);
      box-shadow: var(--frame-subtle);
    }
  }

  /* Match the primary button used in menus. */
  &__continue {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    min-block-size: 2.75rem;
    margin: var(--pixel);
    padding: var(--space-2) var(--space-6);
    background: var(--color-accent);
    box-shadow:
      inset 0 var(--pixel) rgb(255 255 255 / 22%),
      inset 0 calc(-1 * var(--pixel)) rgb(0 0 0 / 28%),
      0 calc(-1 * var(--pixel)) var(--color-accent-shade),
      0 var(--pixel) var(--color-accent-shade),
      calc(-1 * var(--pixel)) 0 var(--color-accent-shade),
      var(--pixel) 0 var(--color-accent-shade);
    color: var(--color-text-inverse);
    font-family: var(--font-family-display);
    font-size: 1.5rem;
    line-height: 1;
    text-decoration: none;

    &:hover {
      color: var(--color-text-inverse);
      filter: brightness(1.1);
    }

    &:focus-visible {
      outline-offset: 6px;
    }
  }
}

@keyframes combat-outcome-in {
  from {
    opacity: 0;
    scale: 0.9;
  }
}
</style>

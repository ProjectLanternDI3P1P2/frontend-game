<script setup lang="ts">
/**
 * The fight screen. Client-rendered (ADR-FE-004): see routeRules.
 * Composes the combat feature; holds no rule of its own.
 */
import CombatCommandPanel from "~/features/combat/components/CombatCommandPanel.vue";
import CombatScene from "~/features/combat/components/CombatScene.vue";
import CombatTurnOrder from "~/features/combat/components/CombatTurnOrder.vue";
import {
  continuePath,
  outcomeTitle,
  safeReturnPath,
} from "~/features/combat/combatRules";
import { useCombat } from "~/features/combat/composables/useCombat";
import { useMotionPreference } from "~/features/combat/composables/useMotionPreference";
import { usePlayerApi } from "~/features/player/api/playerApi";
import HeroXpBar from "~/features/player/components/HeroXpBar.vue";
import { useHeroProgress } from "~/features/player/composables/useHeroProgress";

definePageMeta({ layout: "game" });
useHead({ title: "Fight" });

const route = useRoute();
/** Null until Player answers: the only hero of a fight is then taken for the player's own. */
const ownHeroIds = ref<string[] | null>(null);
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
 * Where to go once the fight is over: back to the run of the fight. Combat has already
 * reported the outcome to Dungeon, so the dungeon snapshot carries it (mobs gone, HP kept,
 * or the run lost): the client never applies an outcome itself (ADR-FE-008). The `returnTo`
 * of the URL is only followed when it is a path of this site; the way back names this fight
 * so that the run does not send the player straight back into it.
 */
const returnTo = computed(() =>
  safeReturnPath(
    route.query.returnTo,
    fight.value ? `/dungeon/${encodeURIComponent(fight.value.dungeonRunId)}` : "/",
  ),
);
const continueTo = computed(() =>
  continuePath(returnTo.value, String(route.params.fightId)),
);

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
    ownHeroIds.value = (await usePlayerApi().listHeroes()).map((hero) => hero.id);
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

onMounted(() => combat.start());
</script>

<template>
  <div class="combat-page" :class="{ 'combat-motion--reduced': reducedMotion }">
    <p v-if="status === 'loading'" class="combat-page__status">Entering the fight…</p>

    <p v-else-if="status === 'error'" class="combat-page__status" role="alert">
      The fight could not be loaded: {{ errorMessage }}
      <NuxtLink :to="returnTo">Back</NuxtLink>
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
        <span>Floor {{ fight.floor }}</span>
        <span>Round {{ fight.round }}</span>
        <span v-if="fight.encounter !== 'Ordinary'" class="combat-page__boss">
          {{ fight.encounter === "Boss" ? "Boss" : "Sub-boss" }}
        </span>
        <span v-if="isSpectator">Spectating</span>
        <button
          type="button"
          class="combat-page__motion"
          :aria-pressed="!reducedMotion"
          @click="toggleMotion"
        >
          Animations: {{ reducedMotion ? "reduced" : "full" }}
        </button>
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
          <NuxtLink ref="continueLink" :to="continueTo" class="combat-page__continue">
            Continue
          </NuxtLink>
        </div>
      </dialog>

      <p class="visually-hidden" aria-live="polite">{{ announcement }}</p>
    </template>
  </div>
</template>

<style scoped lang="scss">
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
  }

  &__hud {
    position: absolute;
    z-index: var(--z-overlay);
    top: var(--space-4);
    left: var(--space-4);
    display: flex;
    gap: var(--space-4);
    padding: var(--space-2) var(--space-4);
    border: 1px solid var(--color-border-subtle);
    border-radius: var(--radius-md);
    background-color: color-mix(in srgb, var(--color-surface-raised) 82%, transparent);
    font-size: var(--font-size-sm);
  }

  &__boss {
    color: var(--color-danger);
    font-weight: 700;
  }

  // Top right, beside the HUD: the middle of the wall holds the torches and banners.
  &__turns {
    position: absolute;
    z-index: var(--z-overlay);
    top: var(--space-4);
    right: var(--space-4);

    // On a narrow screen the HUD takes the top: the order goes under it.
    @media (max-width: 720px) {
      top: calc(var(--space-4) + 3rem);
    }
  }

  &__motion {
    padding: 0 var(--space-2);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-pill);
    background: transparent;
    color: var(--color-text-muted);
    font: inherit;
    font-size: var(--font-size-xs);
    cursor: pointer;

    &:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
  }

  &__panel {
    position: absolute;
    z-index: var(--z-overlay);
    left: 50%;
    bottom: var(--space-4);
    translate: -50% 0;
    inline-size: min(60rem, calc(100% - 2 * var(--space-4)));
  }

  &__error {
    margin: 0 0 var(--space-2);
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-md);
    background: color-mix(in srgb, var(--color-surface-raised) 90%, transparent);
    color: var(--color-danger);
    font-size: var(--font-size-sm);
  }

  &__outcome {
    position: absolute;
    z-index: calc(var(--z-overlay) + 1);
    inset: 0;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    inline-size: 100%;
    block-size: 100%;
    max-inline-size: none;
    max-block-size: none;
    margin: 0;
    padding: 0;
    border: 0;
    color: inherit;
    background: rgb(0 0 0 / 55%);
  }

  &__outcome-card {
    display: grid;
    gap: var(--space-3);
    justify-items: center;
    padding: var(--space-6) var(--space-7);
    border: 3px solid var(--palette-parchment-700);
    border-radius: 18px;
    background: var(--palette-parchment-300);
    color: var(--palette-charcoal-700);
    font-family: var(--font-family-display);
    text-align: center;

    h1 {
      margin: 0;
      font-size: 2.5rem;
    }

    p {
      margin: 0;
    }

    &--victory h1 {
      color: var(--palette-gold-600);
    }
    &--defeat h1 {
      color: var(--palette-blood-600);
    }
  }

  &__xp {
    display: grid;
    gap: var(--space-2);
    inline-size: 100%;
  }

  &__continue {
    padding: var(--space-2) var(--space-5);
    border: 2px solid var(--palette-charcoal-700);
    border-radius: 10px;
    background: #fff;
    color: inherit;
    font-weight: 700;
    text-decoration: none;

    &:focus-visible {
      outline: 3px solid var(--color-focus-ring);
      outline-offset: 3px;
    }
  }
}
</style>

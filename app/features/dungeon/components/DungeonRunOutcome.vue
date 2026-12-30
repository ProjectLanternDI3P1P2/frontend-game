<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useMotionPreference } from "~/features/combat/composables/useMotionPreference";
import UiButton from "~/shared/ui/UiButton.vue";
import UiPixelIcon from "~/shared/ui/UiPixelIcon.vue";
import { ButtonVariant } from "~/shared/ui/ui.types";
import type { DungeonRunResponse } from "../types";
import type { RunRecapDetails } from "../composables/useRunRecap";
import DungeonRunReport from "./DungeonRunReport.vue";

const props = withDefaults(
  defineProps<{
    run: DungeonRunResponse;
    roomsVisited: number;
    roomsTotal: number;
    details?: RunRecapDetails;
    loading?: boolean;
    unavailable?: string[];
    xpPending?: boolean;
    leaving?: boolean;
    error?: string;
  }>(),
  { leaving: false, error: "", details: undefined, unavailable: () => [] },
);
defineEmits<{ leave: []; refresh: [] }>();

const { reduced } = useMotionPreference();
const dialog = ref<HTMLDialogElement | null>(null);
const action = ref<{ $el: HTMLElement } | null>(null);
const recap = ref(reduced.value || props.run.status === "abandoned");
const won = computed(() => props.run.status === "won");
const abandoned = computed(() => props.run.status === "abandoned");
const title = computed(() =>
  won.value ? "Victory" : abandoned.value ? "Run abandoned" : "Defeat",
);
const description = computed(() =>
  won.value
    ? "The final boss has fallen. The dungeon is conquered."
    : abandoned.value
      ? "The owner ended this expedition."
      : `Your party fell on floor ${props.run.currentFloor + 1}. The expedition ends here.`,
);
const bossesDefeated = computed(() =>
  Math.min(
    props.run.floorCount,
    props.run.currentFloor + Number(props.run.floorBossDefeated),
  ),
);

let revealTimer: ReturnType<typeof setTimeout> | undefined;
async function showRecap() {
  if (recap.value) return;
  clearTimeout(revealTimer);
  recap.value = true;
  await nextTick();
  action.value?.$el.focus();
}

onMounted(async () => {
  // The native modal puts the expedition behind it out of the tab order and traps focus.
  dialog.value?.showModal();
  if (!recap.value) revealTimer = setTimeout(() => void showRecap(), 2600);
  await nextTick();
  action.value?.$el.focus();
});
onBeforeUnmount(() => {
  clearTimeout(revealTimer);
  dialog.value?.close();
});
</script>

<template>
  <dialog
    ref="dialog"
    class="run-outcome"
    :class="{
      'run-outcome--won': won,
      'run-outcome--lost': !won && !abandoned,
      'run-outcome--recap': recap,
      'run-outcome--reduced': reduced,
    }"
    aria-labelledby="run-outcome-title"
    aria-describedby="run-outcome-description"
    data-cy="run-outcome"
    @cancel.prevent="showRecap"
  >
    <div class="run-outcome__atmosphere" aria-hidden="true">
      <i v-for="n in 16" :key="n" :style="{ '--n': n }" />
    </div>

    <div class="run-outcome__content">
      <header class="run-outcome__header">
        <p class="run-outcome__eyebrow">
          {{ recap ? "Expedition report" : "The expedition is over" }}
        </p>
        <div class="run-outcome__seal" aria-hidden="true">
          <UiPixelIcon :name="won ? 'trophy' : abandoned ? 'door' : 'sword'" />
        </div>
        <h1 id="run-outcome-title" class="run-outcome__title">{{ title }}</h1>
        <p id="run-outcome-description" class="run-outcome__description">
          {{ description }}
        </p>
      </header>

      <section
        v-if="recap"
        class="run-outcome__report"
        aria-label="Run recap"
        data-cy="run-recap"
      >
        <div class="run-outcome__report-heading">
          <h2>Run recap</h2>
          <span>{{
            run.dungeonLevel && run.dungeonLevel > 1
              ? `NG+${run.dungeonLevel - 1}`
              : "Dungeon"
          }}</span>
        </div>

        <ol class="run-outcome__floors" aria-label="Floor progression" role="list">
          <li
            v-for="floor in run.floorCount"
            :key="floor"
            :class="{
              'run-outcome__floor--cleared': floor <= bossesDefeated,
              'run-outcome__floor--last': floor === run.currentFloor + 1,
            }"
          >
            <span class="run-outcome__floor-mark" aria-hidden="true">
              <UiPixelIcon v-if="floor <= bossesDefeated" name="trophy" />
              <template v-else>{{ floor }}</template>
            </span>
            <span>Floor {{ floor }}</span>
            <small>{{
              floor <= bossesDefeated
                ? "Cleared"
                : floor === run.currentFloor + 1
                  ? "Reached"
                  : "Unreached"
            }}</small>
          </li>
        </ol>

        <DungeonRunReport
          :run="run"
          :details="details"
          :loading="loading"
          :xp-pending="xpPending"
        />
        <div class="run-outcome__refresh">
          <p v-if="unavailable?.length" role="status">
            Some details are unavailable: {{ unavailable.join(", ") }}.
          </p>
          <UiButton
            :variant="ButtonVariant.GHOST"
            :disabled="loading"
            @click="$emit('refresh')"
            >{{ loading ? "Loading details…" : "Refresh details" }}</UiButton
          >
        </div>
        <p class="run-outcome__floor-detail">
          <UiPixelIcon name="map" />
          Last floor: {{ roomsVisited }} / {{ roomsTotal }} rooms explored
          <span aria-hidden="true">·</span>
          {{ run.openedChestElementIds.length }}
          {{ run.openedChestElementIds.length === 1 ? "chest" : "chests" }} opened
        </p>
        <p class="run-outcome__seed">
          Seed <code>{{ run.seed }}</code>
        </p>
      </section>

      <footer class="run-outcome__footer">
        <template v-if="recap">
          <p v-if="error" role="alert">{{ error }}</p>
          <UiButton
            ref="action"
            :busy="leaving"
            data-cy="leave-run-recap"
            @click="$emit('leave')"
          >
            <template #icon><UiPixelIcon name="door" /></template>
            Back to camp
          </UiButton>
        </template>
        <UiButton
          v-else
          ref="action"
          :variant="ButtonVariant.GHOST"
          data-cy="skip-run-outcome"
          @click="showRecap"
        >
          View recap <span aria-hidden="true">→</span>
        </UiButton>
      </footer>
    </div>
  </dialog>
</template>

<style scoped lang="scss">
.run-outcome {
  --outcome-color: var(--color-text-muted);

  position: fixed;
  inset: 0;
  box-sizing: border-box;
  inline-size: 100%;
  max-inline-size: none;
  block-size: 100%;
  max-block-size: none;
  margin: 0;
  border: 0;
  padding: var(--space-5) var(--space-4);
  overflow: auto;
  overscroll-behavior: contain;
  color: var(--color-text-primary);
  background:
    radial-gradient(
      ellipse at 50% 30%,
      color-mix(in srgb, var(--outcome-color) 12%, transparent),
      transparent 65%
    ),
    color-mix(in srgb, var(--color-surface-sunken) 96%, transparent);

  &::backdrop {
    background: var(--color-surface-sunken);
    opacity: 0.8;
  }

  &--won {
    --outcome-color: var(--color-text-highlight);
  }
  &--lost {
    --outcome-color: var(--color-danger);
  }

  &__content {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: var(--space-5);
    inline-size: min(42rem, 100%);
    min-block-size: 100%;
    margin-inline: auto;
    text-align: center;
  }

  &__header {
    display: grid;
    justify-items: center;
    gap: var(--space-3);
  }
  &__eyebrow {
    margin: 0;
    color: var(--outcome-color);
    font-family: var(--font-family-display);
    font-size: var(--font-size-lg);
    letter-spacing: 0.18em;
    text-transform: uppercase;
  }

  &__seal {
    position: relative;
    display: grid;
    place-items: center;
    inline-size: 8rem;
    block-size: 8rem;
    margin-block: var(--space-5);
    color: var(--outcome-color);
    border: var(--pixel) solid currentcolor;
    box-shadow:
      var(--frame-subtle),
      0 0 4rem color-mix(in srgb, var(--outcome-color) 18%, transparent);
    rotate: 45deg;

    &::before {
      position: absolute;
      inset: var(--space-2);
      border: var(--pixel) solid currentcolor;
      opacity: 0.3;
      content: "";
    }
    :deep(svg) {
      inline-size: 3.5rem;
      block-size: 3.5rem;
      rotate: -45deg;
    }
  }

  &__title {
    margin: 0;
    color: var(--outcome-color);
    font-family: var(--font-family-brand);
    font-size: clamp(4.5rem, 13vw, 8rem);
    font-weight: var(--font-weight-regular);
    line-height: 1;
    text-transform: none;
    text-shadow: 0 var(--pixel) var(--color-surface-sunken);
  }
  &__description {
    max-inline-size: 36rem;
    margin: 0;
    color: var(--color-text-muted);
    text-wrap: balance;
  }

  &--recap &__seal {
    inline-size: 3rem;
    block-size: 3rem;
    margin-block: var(--space-2);
    :deep(svg) {
      inline-size: 1.5rem;
      block-size: 1.5rem;
    }
  }
  &--recap &__title {
    font-size: clamp(3rem, 5vw, 4.5rem);
  }
  &--recap &__header {
    grid-template-columns: auto auto;
    justify-content: center;
    column-gap: var(--space-4);
  }
  &--recap &__eyebrow {
    grid-column: 1 / -1;
    font-size: 1.125rem;
  }
  &--recap &__description {
    grid-column: 1 / -1;
  }
  &--recap &__footer {
    position: sticky;
    bottom: 0;
    padding-block: var(--space-3);
    background: color-mix(in srgb, var(--color-surface-sunken) 96%, transparent);
    border-block-start: var(--pixel) solid var(--color-border-subtle);
  }
  &--recap &__content {
    inline-size: min(74rem, 100%);
  }

  &__report {
    padding: var(--space-5);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong), var(--shadow-lg);
    border-block-start: var(--pixel) solid var(--outcome-color);
    text-align: start;
  }
  &__report-heading {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
    h2 {
      margin: 0;
      font-size: var(--font-size-xl);
    }
    span {
      color: var(--color-text-muted);
      font-family: var(--font-family-display);
      font-size: var(--font-size-lg);
    }
  }

  &__floors {
    display: flex;
    gap: var(--space-2);
    margin: var(--space-5) 0;
    padding: var(--space-1);
    overflow-x: auto;
    list-style: none;

    li {
      display: grid;
      flex: 1;
      justify-items: center;
      gap: var(--space-1);
      min-inline-size: 3.5rem;
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
      small {
        font-size: var(--font-size-xs);
      }
    }
  }
  &__floor-mark {
    display: grid;
    place-items: center;
    inline-size: 2rem;
    block-size: 2rem;
    margin-block-end: var(--space-1);
    background: var(--color-surface-sunken);
    box-shadow: var(--frame-subtle);
    font-family: var(--font-family-display);
    font-size: var(--font-size-lg);
  }
  &__floor--cleared &__floor-mark {
    color: var(--color-text-highlight);
    box-shadow: var(--frame-accent);
  }
  &__floor--last:not(.run-outcome__floor--cleared) &__floor-mark {
    color: var(--outcome-color);
    outline: var(--pixel) solid currentcolor;
  }

  &__refresh {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-3);
    margin-block-start: var(--space-4);
    p {
      flex: 1;
      margin: 0;
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
    }
  }
  &__floor-detail {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    margin-block: var(--space-4);
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
  }
  &__seed {
    margin: 0;
    padding-block-start: var(--space-3);
    border-block-start: var(--pixel) solid var(--color-border-subtle);
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
    code {
      margin-inline-start: var(--space-2);
      overflow-wrap: anywhere;
    }
  }
  &__footer {
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    p {
      margin: 0 0 var(--space-2);
      color: var(--color-text-muted);
    }
    small {
      color: var(--color-text-muted);
    }
    [role="alert"] {
      color: var(--color-danger);
    }
  }

  &__atmosphere {
    position: fixed;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    i {
      position: absolute;
      top: 60%;
      left: calc(var(--n) * 6%);
      inline-size: var(--pixel);
      block-size: calc(2 * var(--pixel));
      background: var(--outcome-color);
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    &:not(.run-outcome--reduced) {
      .run-outcome__header {
        animation: outcome-arrive 650ms var(--easing-standard) both;
      }
      .run-outcome__report {
        animation: outcome-arrive 450ms var(--easing-standard) both;
      }
      &:not(.run-outcome--recap) .run-outcome__seal {
        animation: outcome-seal 900ms var(--easing-standard) both;
      }
      &.run-outcome--won .run-outcome__atmosphere i {
        animation: outcome-embers 2400ms calc(var(--n) * 55ms) ease-out both;
      }
      &.run-outcome--lost .run-outcome__atmosphere i {
        animation: outcome-ashes 2200ms calc(var(--n) * 45ms) ease-out both;
      }
    }
  }
}

@keyframes outcome-arrive {
  from {
    opacity: 0;
    transform: translateY(var(--space-4));
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
@keyframes outcome-seal {
  from {
    opacity: 0;
    scale: 1.8;
  }
  to {
    opacity: 1;
    scale: 1;
  }
}
@keyframes outcome-embers {
  15% {
    opacity: 0.8;
  }
  to {
    opacity: 0;
    transform: translateY(-45vh) rotate(160deg);
  }
}
@keyframes outcome-ashes {
  from {
    transform: translateY(-30vh);
  }
  20% {
    opacity: 0.5;
  }
  to {
    opacity: 0;
    transform: translateY(30vh) rotate(90deg);
  }
}
</style>

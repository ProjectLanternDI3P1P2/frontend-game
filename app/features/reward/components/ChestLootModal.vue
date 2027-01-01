<script setup lang="ts">
/**
 * A chest opening, staged like a slot machine: the chest shakes while Reward draws the
 * loot, bursts open in the colour of its best find, then each item spins on a reel of icons
 * that slows down, ticking, before it lands. The rarer the item, the longer the suspense.
 * Skip jumps to the loot at any time; a chest opened before shows its loot at once.
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { useInventoryApi } from "../api/inventoryApi";
import { useChestSounds } from "../chestSounds";
import { bestRarity, lootIcon, reelStrip, spinDuration } from "../chestReveal";
import { describeClaimError, rarityTone } from "../inventoryRules";
import type { ChestLootInteraction } from "../types";
import ItemIcon from "./ItemIcon.vue";
import { useMotionPreference } from "~/features/combat/composables/useMotionPreference";
import { itemSprite, openedItemSprite } from "~/features/dungeon/tiles/sprites";
import UiButton from "~/shared/ui/UiButton.vue";
import UiModal from "~/shared/ui/UiModal.vue";
import UiPixelIcon from "~/shared/ui/UiPixelIcon.vue";
import { ButtonVariant, ModalSize } from "~/shared/ui/ui.types";

const props = defineProps<{
  interaction: ChestLootInteraction;
}>();

const inventoryApi = useInventoryApi();
const emit = defineEmits<{
  claimed: [elementId: string | number];
  retry: [];
  close: [];
}>();

const sounds = useChestSounds();
const { reduced } = useMotionPreference();

const title = computed(() =>
  props.interaction.status === "success" ? "Chest loot" : "Opening chest",
);

type ClaimStatus = "idle" | "busy" | "done" | "error";
const claimStatus = ref<ClaimStatus>("idle");
const claimMessage = ref<string | null>(null);

const items = computed(() => props.interaction.result?.items ?? []);
const showsLoot = computed(
  () =>
    props.interaction.status === "success" &&
    !props.interaction.result?.alreadyClaimed &&
    !props.interaction.result?.reservedForAnotherHero,
);

// ---- The reveal ---------------------------------------------------------------------------

/** waiting: Reward draws the loot. charging → burst → spinning: the show. done: the loot. */
type Phase = "waiting" | "charging" | "burst" | "spinning" | "done";
const phase = ref<Phase>("waiting");
/** Items landed so far, in order. */
const landed = ref(0);
const REEL_LENGTH = 22;
const CELL = 72; // ItemIcon at scale 3.
const reels = computed(() =>
  items.value.map((item) => reelStrip(lootIcon(item), REEL_LENGTH)),
);
const best = computed(() => bestRarity(items.value));
const playing = computed(() => ["charging", "burst", "spinning"].includes(phase.value));

const chest = computed(() =>
  phase.value === "waiting" || phase.value === "charging"
    ? itemSprite(props.interaction.chestElementId)
    : openedItemSprite(props.interaction.chestElementId),
);
const chestStyle = computed(() => ({
  "--sx": chest.value.x,
  "--sy": chest.value.y,
  "--sw": chest.value.w,
  "--sh": chest.value.h,
}));

/** Twenty sparks thrown out of the chest, each its own way. */
const sparks = Array.from({ length: 20 }, (_, index) => ({
  angle: `${(index / 20) * 360 + (index % 3) * 7}deg`,
  distance: `${7 + (index % 4) * 3}rem`,
  delay: `${(index % 5) * 30}ms`,
}));

let show = 0;
const timers = new Set<ReturnType<typeof setTimeout>>();
const pace = () => (reduced.value ? 0.3 : 1);

function later(ms: number, run: number): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      resolve(run === show);
    }, ms * pace());
    timers.add(timer);
  });
}

function stopShow(): void {
  show++;
  for (const timer of timers) clearTimeout(timer);
  timers.clear();
}

/** The ticks of a reel follow its easing (ease-out cubic): fast first, then slower. */
function scheduleTicks(duration: number, run: number): void {
  for (let step = 1; step <= REEL_LENGTH; step++) {
    const at = 1 - Math.cbrt(1 - step / REEL_LENGTH);
    void later(at * duration, run).then((live) => live && sounds.tick(step));
  }
}

async function playShow(): Promise<void> {
  const run = ++show;
  landed.value = 0;
  phase.value = "charging";
  for (let shake = 0; shake < 4; shake++) {
    sounds.rattle();
    if (!(await later(260, run))) return;
  }
  phase.value = "burst";
  sounds.burst();
  if (!(await later(650, run))) return;
  phase.value = "spinning";
  for (const item of items.value) {
    void revealNext();
    const duration = spinDuration(item.rarity);
    scheduleTicks(duration, run);
    if (!(await later(duration, run))) return;
    landed.value++;
    sounds.land(rarityTone(item.rarity));
    if (!(await later(380, run))) return;
  }
  finish();
}

/** A long loot scrolls: the reel that spins comes into view. */
const list = ref<HTMLElement | null>(null);
async function revealNext(): Promise<void> {
  await nextTick();
  list.value?.querySelector(".chest-loot__item--spinning")?.scrollIntoView?.({
    block: "nearest",
    behavior: reduced.value ? "auto" : "smooth",
  });
}

function finish(): void {
  phase.value = "done";
  landed.value = items.value.length;
}

function skip(): void {
  if (!playing.value) return;
  stopShow();
  finish();
  sounds.land(best.value);
}

function stageFor(interaction: ChestLootInteraction): void {
  stopShow();
  if (interaction.status !== "success") {
    phase.value = "waiting";
    return;
  }
  const result = interaction.result;
  // A chest opened before, or one with nothing to show: no show.
  if (!showsLoot.value || !result?.items.length || result.alreadyGenerated) finish();
  else void playShow();
}

// A new chest starts with nothing taken yet; its loot arriving starts the show.
watch(
  () => [props.interaction.chestElementId, props.interaction.status] as const,
  ([element], previous) => {
    if (element !== previous?.[0]) {
      claimStatus.value = "idle";
      claimMessage.value = null;
    }
    stageFor(props.interaction);
  },
  { immediate: true },
);
onBeforeUnmount(stopShow);

/** Space or Enter skip the show, wherever the focus is in the dialog. */
function onKeydown(event: KeyboardEvent): void {
  if (playing.value && (event.key === " " || event.key === "Enter")) {
    event.preventDefault();
    skip();
  }
}

// ---- Taking the loot ----------------------------------------------------------------------

const canClaim = computed(
  () =>
    props.interaction.status === "success" &&
    !!props.interaction.result?.openerHeroId &&
    !props.interaction.result.alreadyClaimed &&
    !props.interaction.result.reservedForAnotherHero &&
    items.value.length > 0 &&
    claimStatus.value !== "done",
);

/** Puts the loot in the hero's bag. Reward is idempotent: a retry never gives twice. */
async function claim(): Promise<void> {
  const result = props.interaction.result;
  if (!canClaim.value || !result?.openerHeroId || claimStatus.value === "busy") return;
  const elementId = props.interaction.chestElementId;
  claimStatus.value = "busy";
  claimMessage.value = null;
  try {
    const claimed = await inventoryApi.claimChest(
      result.openerHeroId,
      result.dungeonRunId,
      result.chestId,
    );
    emit("claimed", elementId);
    if (props.interaction.chestElementId !== elementId) return;
    claimStatus.value = "done";
    sounds.take();
    claimMessage.value = claimed.alreadyEmpty
      ? "This chest was already emptied: its loot is in a bag."
      : "The loot is in your bag.";
  } catch (error) {
    if (props.interaction.chestElementId !== elementId) return;
    claimStatus.value = "error";
    claimMessage.value = describeClaimError(error);
  }
}
</script>

<template>
  <UiModal
    :model-value="true"
    :title="title"
    :size="ModalSize.LG"
    dialog-class="chest-loot-dialog"
    @close="$emit('close')"
  >
    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
    <div
      class="chest-loot"
      :class="[
        `chest-loot--${phase}`,
        `chest-loot--best-${best}`,
        { 'chest-loot--reduced': reduced },
      ]"
      @keydown="onKeydown"
    >
      <div class="chest-loot__stage" aria-hidden="true">
        <span class="chest-loot__rays" />
        <span class="chest-loot__glow" />
        <span class="chest-loot__chest" :style="chestStyle" />
        <span
          v-for="(spark, index) in sparks"
          :key="index"
          class="chest-loot__spark"
          :style="{
            '--angle': spark.angle,
            '--distance': spark.distance,
            '--delay': spark.delay,
          }"
        />
      </div>

      <output
        v-if="interaction.status === 'loading'"
        class="chest-loot__status"
        aria-label="Chest loot status"
        aria-live="polite"
      >
        Generating loot…
      </output>

      <div
        v-else-if="interaction.status === 'error'"
        class="chest-loot__error"
        role="alert"
      >
        <p>The chest could not be opened.</p>
        <p>{{ interaction.errorMessage }}</p>
      </div>

      <div v-else class="chest-loot__result">
        <p v-if="interaction.result?.alreadyClaimed" class="chest-loot__status">
          This chest has already been emptied.
        </p>
        <p
          v-else-if="interaction.result?.reservedForAnotherHero"
          class="chest-loot__status"
        >
          Only the player who opened this chest can take its loot.
        </p>
        <template v-else>
          <p v-if="interaction.result?.alreadyGenerated" class="chest-loot__recalled">
            This chest was already opened. Here is its saved loot.
          </p>
          <ul ref="list" class="chest-loot__items" aria-label="Chest items">
            <li
              v-for="(item, index) in items"
              :key="item.itemId"
              class="chest-loot__item"
              :class="[
                `chest-loot__item--${rarityTone(item.rarity)}`,
                {
                  'chest-loot__item--landed': index < landed,
                  'chest-loot__item--spinning':
                    phase === 'spinning' && index === landed,
                },
              ]"
              :style="{
                '--reel-shift': `${-REEL_LENGTH * CELL}px`,
                '--spin': `${spinDuration(item.rarity) * (reduced ? 0.3 : 1)}ms`,
              }"
            >
              <span class="chest-loot__slot" aria-hidden="true">
                <span class="chest-loot__reel">
                  <ItemIcon
                    v-for="(cell, cellIndex) in reels[index]"
                    :key="cellIndex"
                    :icon="cell"
                    :scale="3"
                  />
                </span>
              </span>
              <span class="chest-loot__label">
                <strong>{{ item.name }}</strong>
                <small>{{ item.rarity }}</small>
              </span>
              <span class="chest-loot__quantity" aria-label="Quantity"
                >×{{ item.quantity }}</span
              >
            </li>
          </ul>
          <p v-if="items.length === 0" class="chest-loot__status">
            The chest is empty.
          </p>
        </template>
        <p
          v-if="claimMessage"
          class="chest-loot__claim"
          :class="{ 'chest-loot__claim--error': claimStatus === 'error' }"
          :role="claimStatus === 'error' ? 'alert' : 'status'"
        >
          {{ claimMessage }}
        </p>
      </div>
    </div>

    <template v-if="interaction.status !== 'loading'" #footer>
      <UiButton
        v-if="playing"
        class="chest-loot__skip"
        :variant="ButtonVariant.GHOST"
        aria-keyshortcuts="Space Enter"
        @click="skip"
      >
        <template #icon><UiPixelIcon name="skip" /></template>
        Skip
      </UiButton>
      <template v-else>
        <UiButton
          v-if="interaction.status === 'error'"
          :variant="ButtonVariant.SECONDARY"
          @click="$emit('retry')"
          >Retry</UiButton
        >
        <UiButton
          v-if="canClaim"
          :variant="ButtonVariant.SUCCESS"
          :busy="claimStatus === 'busy'"
          :disabled="claimStatus === 'busy'"
          @click="claim"
          >Take the loot</UiButton
        >
        <UiButton
          :variant="canClaim ? ButtonVariant.GHOST : ButtonVariant.PRIMARY"
          @click="$emit('close')"
          >Close</UiButton
        >
      </template>
    </template>
  </UiModal>
</template>

<style scoped lang="scss">
// Rarity colours, shared by the glow, the rays, the slots and the labels.
$rarities: (
  common: var(--color-rarity-common),
  uncommon: var(--color-rarity-uncommon),
  rare: var(--color-rarity-rare),
  legendary: var(--color-rarity-legendary),
  epic: var(--color-rarity-epic),
);

.chest-loot {
  --best: var(--color-rarity-common);
  --cell: 72px;

  display: grid;
  gap: var(--space-4);

  @each $name, $color in $rarities {
    &--best-#{$name} {
      --best: #{$color};
    }
  }

  // ---- Stage --------------------------------------------------------------------------

  &__stage {
    position: relative;
    display: grid;
    block-size: 9.5rem;
    place-items: center;
    overflow: hidden;
    margin: calc(-1 * var(--space-5)) calc(-1 * var(--space-5)) 0;
    background: radial-gradient(
      ellipse at 50% 70%,
      color-mix(in srgb, var(--best) 14%, var(--color-surface-sunken)),
      var(--color-surface-sunken) 70%
    );
  }

  &__chest {
    --px: 5px;

    position: relative;
    z-index: 2;
    inline-size: calc(var(--sw) * var(--px));
    block-size: calc(var(--sh) * var(--px));
    background: url("~/assets/dongeon/objects.png") calc(-1 * var(--sx) * var(--px))
      calc(-1 * var(--sy) * var(--px)) / calc(320 * var(--px)) calc(480 * var(--px));
    image-rendering: pixelated;
    filter: drop-shadow(0 var(--space-2) var(--space-2) rgb(0 0 0 / 60%));
  }

  // The light that leaks from the lid: the colour of the best find is a promise.
  &__glow {
    position: absolute;
    z-index: 1;
    inline-size: 9rem;
    block-size: 9rem;
    border-radius: var(--radius-pill);
    background: radial-gradient(circle, var(--best), transparent 65%);
    opacity: 0;
    scale: 0.4;
    transition:
      opacity var(--duration-slow) var(--easing-standard),
      scale var(--duration-slow) var(--easing-standard);
  }

  &__rays {
    position: absolute;
    inline-size: 40rem;
    block-size: 40rem;
    background: repeating-conic-gradient(
      color-mix(in srgb, var(--best) 55%, transparent) 0deg 8deg,
      transparent 8deg 22.5deg
    );
    mask: radial-gradient(circle, #000 8%, transparent 45%);
    opacity: 0;
    scale: 0.3;
    transition:
      opacity 400ms var(--easing-standard),
      scale 600ms var(--easing-standard);
  }

  &__spark {
    position: absolute;
    z-index: 3;
    inline-size: var(--pixel);
    block-size: var(--pixel);
    background: var(--best);
    box-shadow: 0 0 0 var(--pixel) color-mix(in srgb, var(--best) 40%, transparent);
    opacity: 0;
  }

  &--waiting &__chest {
    animation: chest-idle 1.4s steps(2) infinite;
  }

  &--charging {
    .chest-loot__chest {
      animation: chest-shake 260ms steps(4) infinite;
    }

    .chest-loot__glow {
      opacity: 0.55;
      scale: 0.9;
      transition-duration: 1s;
    }
  }

  &--burst,
  &--spinning,
  &--done {
    .chest-loot__glow {
      opacity: 0.8;
      scale: 1.3;
    }

    .chest-loot__rays {
      opacity: 1;
      scale: 1;
      animation: chest-rays 9s linear infinite;
    }
  }

  &--burst {
    .chest-loot__chest {
      animation: chest-pop 450ms var(--easing-standard);
    }

    .chest-loot__stage {
      animation: chest-flash 500ms ease-out;
    }

    .chest-loot__spark {
      animation: chest-spark 750ms var(--easing-standard) var(--delay) both;
    }
  }

  // Reduced motion: the light without the movement.
  &--reduced {
    .chest-loot__chest,
    .chest-loot__rays,
    .chest-loot__stage,
    .chest-loot__spark {
      animation: none !important;
    }
  }

  // ---- Loot ---------------------------------------------------------------------------

  &__status,
  &__recalled,
  &__error p {
    margin: 0;
  }

  &__status,
  &__recalled {
    display: block;
    color: var(--color-text-muted);
    text-align: center;
  }

  &__error {
    display: grid;
    gap: var(--space-2);
    color: var(--color-danger);
    text-align: center;
  }

  &__result {
    display: grid;
    gap: var(--space-4);
  }

  &__items {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    // Not `none`: Safari would stop announcing the list.
    list-style-type: "";
  }

  &__item {
    --tone: var(--color-rarity-common);

    display: grid;
    grid-template-columns: var(--cell) minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-2);
    padding-inline-end: var(--space-4);
    margin: var(--pixel);
    background: var(--color-surface-overlay);
    box-shadow: var(--frame-subtle);
    transition:
      box-shadow var(--duration-slow) var(--easing-standard),
      background-color var(--duration-slow) var(--easing-standard);

    @each $name, $color in $rarities {
      &--#{$name} {
        --tone: #{$color};
      }
    }
  }

  // A hollow in the stone, the window of the reel.
  &__slot {
    position: relative;
    display: block;
    inline-size: var(--cell);
    block-size: var(--cell);
    overflow: hidden;
    background: var(--color-surface-sunken);
    box-shadow:
      inset var(--pixel) var(--pixel) rgb(0 0 0 / 55%),
      inset calc(-1 * var(--pixel)) calc(-1 * var(--pixel)) rgb(255 255 255 / 8%);
  }

  &__reel {
    display: flex;
    flex-direction: column;
    // Waiting reels show a dark cell; once landed, the item's icon (the last one).
    translate: 0 var(--reel-shift);
    opacity: 0;
  }

  &__label {
    display: grid;
    gap: var(--space-1);
    min-inline-size: 0;
    opacity: 0;
    translate: var(--space-3) 0;
    transition:
      opacity var(--duration-slow) var(--easing-standard),
      translate var(--duration-slow) var(--easing-standard);

    strong {
      color: var(--tone);
      overflow: hidden;
      font-family: var(--font-family-display);
      font-size: 1.375rem;
      font-weight: var(--font-weight-regular);
      line-height: 1.05;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    small {
      color: var(--tone);
      font-size: var(--font-size-xs);
      font-weight: var(--font-weight-bold);
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
  }

  &__quantity {
    font-family: var(--font-family-display);
    font-size: 1.5rem;
    font-variant-numeric: tabular-nums;
    opacity: 0;
  }

  &__item--spinning {
    box-shadow: var(--frame-strong);

    .chest-loot__reel {
      opacity: 1;
      animation: chest-reel var(--spin) cubic-bezier(0.33, 1, 0.68, 1) both;
    }

    .chest-loot__slot::after {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        var(--color-surface-sunken),
        transparent 30% 70%,
        var(--color-surface-sunken)
      );
      content: "";
    }
  }

  &__item--landed {
    background: color-mix(in srgb, var(--tone) 14%, var(--color-surface-overlay));
    box-shadow:
      0 calc(-1 * var(--pixel)) var(--tone),
      0 var(--pixel) var(--tone),
      calc(-1 * var(--pixel)) 0 var(--tone),
      var(--pixel) 0 var(--tone);

    .chest-loot__reel {
      opacity: 1;
    }

    .chest-loot__slot {
      background: color-mix(in srgb, var(--tone) 26%, var(--color-surface-sunken));
      animation: chest-land 420ms var(--easing-standard);
    }

    .chest-loot__label,
    .chest-loot__quantity {
      opacity: 1;
      translate: 0 0;
    }
  }

  &--reduced .chest-loot__slot {
    animation: none !important;
  }

  // The rarest finds keep glowing.
  &__item--landed.chest-loot__item--legendary .chest-loot__slot,
  &__item--landed.chest-loot__item--epic .chest-loot__slot {
    box-shadow:
      inset 0 0 var(--space-4) color-mix(in srgb, var(--tone) 70%, transparent),
      inset var(--pixel) var(--pixel) rgb(0 0 0 / 40%);
  }

  &__claim {
    margin: 0;
    color: var(--color-success);
    text-align: center;
  }

  &__claim--error {
    color: var(--color-danger);
  }

  @media (max-width: 480px) {
    &__stage {
      block-size: 8.5rem;
    }

    &__chest {
      --px: 4px;
    }

    &__item {
      gap: var(--space-3);
    }

    &__label strong {
      font-size: 1.125rem;
    }
  }
}

@keyframes chest-idle {
  50% {
    translate: 0 calc(-1 * var(--pixel));
  }
}

@keyframes chest-shake {
  0% {
    translate: calc(-1 * var(--pixel)) 0;
    rotate: -2deg;
  }
  50% {
    translate: var(--pixel) calc(-1 * var(--pixel));
    rotate: 2deg;
  }
  100% {
    translate: calc(-1 * var(--pixel)) 0;
    rotate: -1deg;
  }
}

@keyframes chest-pop {
  0% {
    scale: 1.35 0.7;
  }
  45% {
    scale: 0.85 1.2;
    translate: 0 calc(-4 * var(--pixel));
  }
  100% {
    scale: 1;
    translate: 0 0;
  }
}

@keyframes chest-flash {
  0% {
    background-color: var(--color-text-primary);
  }
}

@keyframes chest-rays {
  to {
    rotate: 1turn;
  }
}

@keyframes chest-spark {
  0% {
    opacity: 1;
    translate: 0 0;
  }
  100% {
    opacity: 0;
    translate: calc(cos(var(--angle)) * var(--distance))
      calc(sin(var(--angle)) * var(--distance));
  }
}

@keyframes chest-reel {
  from {
    translate: 0 0;
  }
  to {
    translate: 0 var(--reel-shift);
  }
}

@keyframes chest-land {
  0% {
    scale: 1.25;
    filter: brightness(2.2);
  }
  100% {
    scale: 1;
    filter: none;
  }
}
</style>

<style lang="scss">
// The dialog teleported to <body>: the reveal stage runs from edge to edge, and Skip or
// Take stays in reach under a long loot.
.ui-modal__dialog.chest-loot-dialog {
  max-height: min(54rem, 100%);
  overflow-x: hidden;

  .ui-modal__footer {
    position: sticky;
    z-index: 1;
    bottom: 0;
    padding-block: var(--space-3) var(--space-4);
    background-color: var(--color-surface-raised);
  }
}
</style>

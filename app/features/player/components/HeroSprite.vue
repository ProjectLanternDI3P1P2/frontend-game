<script setup lang="ts">
/**
 * Pixel-art hero drawn on a canvas from stacked Mana Seed sheets (approach of the
 * character-creator POC). Every layer of a frame is drawn in the same pass, once all the
 * sheets are loaded, so the body, underwear, hair and headwear always show the same frame:
 * they can never drift apart or flash in one by one.
 *
 * With `gear`, the hero is drawn from the armed page of the art instead, on guard, wearing
 * and holding those pieces: the unarmed page has no clothes nor weapons.
 *
 * Still: "stand, facing down". Animated: "walk, facing down", with the artist's timing.
 * Under `prefers-reduced-motion` only the still frame is drawn.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  heroCombatPieces,
  heroCombatPage,
  shieldShift,
  heroLayerUrls,
  heroSheetUrl,
  type HeroAppearance,
} from "../appearance";
import type { HeroGear } from "../equipmentLook";
import type { HeroClassCode } from "../types";

const props = withDefaults(
  defineProps<{
    classCode?: HeroClassCode | null;
    appearance?: Partial<HeroAppearance> | null;
    /** What the hero wears and holds over its class headwear. */
    gear?: HeroGear | null;
    /** Screen pixels per source pixel: a whole number, so the pixels stay square. */
    scale?: number;
    animated?: boolean;
    label?: string;
  }>(),
  {
    classCode: null,
    appearance: null,
    gear: null,
    scale: 1,
    animated: false,
    label: "",
  },
);

const CELL = 64;
/** The figure fits this window of every 64×64 cell. */
const UNARMED_VIEW = { x: 16, y: 8, width: 32, height: 40 } as const;
/** Wider on both sides, for the weapon: the hero keeps its place and its size. */
const ARMED_VIEW = { x: 8, y: 8, width: 48, height: 40 } as const;
/** Polearm shafts reach below the one-handed portrait's crop. */
const TWO_HANDED_VIEW = { x: 8, y: 8, width: 48, height: 48 } as const;
const STAND = { row: 0, frames: [{ column: 0, ms: 1000 }] };
const WALK = {
  row: 4,
  frames: [0, 1, 2, 3, 4, 5].map((column) => ({ column, ms: 135 })),
};

/** "On guard, facing down", on the armed page. */
const GUARD = {
  row: 0,
  frames: [0, 1, 2, 3].map((column) => ({ column, ms: 200 })),
};

const canvas = ref<HTMLCanvasElement | null>(null);
const armed = computed(() => Object.values(props.gear ?? {}).some(Boolean));
const layers = computed(() => {
  if (!armed.value)
    return heroLayerUrls(props.classCode, props.appearance).map((url) => ({
      url,
      dx: 0,
    }));
  return heroCombatPieces(props.classCode, props.appearance, props.gear).map(
    ({ slot, piece }) => ({
      url: heroSheetUrl(heroCombatPage(props.gear), slot, piece),
      dx:
        slot === "shield" ? shieldShift(heroCombatPage(props.gear), "south", piece) : 0,
    }),
  );
});
const view = computed(() =>
  !armed.value
    ? UNARMED_VIEW
    : heroCombatPage(props.gear) === "pONE2"
      ? ARMED_VIEW
      : TWO_HANDED_VIEW,
);
const width = computed(() => view.value.width * props.scale);
const height = computed(() => view.value.height * props.scale);

const sheets = new Map<string, Promise<HTMLImageElement>>();

function loadSheet(url: string): Promise<HTMLImageElement> {
  let sheet = sheets.get(url);
  if (!sheet) {
    sheet = new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Missing hero sheet: ${url}`));
      image.src = url;
    });
    sheets.set(url, sheet);
  }
  return sheet;
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** Bumped on every restart: a frame drawn for an older look is dropped. */
let generation = 0;

const prefersReducedMotion = () =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;

async function play(): Promise<void> {
  clearTimeout(timer);
  const current = ++generation;
  const context = canvas.value?.getContext("2d");
  if (!context) return;

  let images: HTMLImageElement[];
  try {
    images = await Promise.all(layers.value.map((layer) => loadSheet(layer.url)));
  } catch {
    return;
  }
  if (current !== generation) return;

  const moves = props.animated && !prefersReducedMotion();
  const loop = armed.value ? GUARD : WALK;
  const animation = moves ? loop : STAND;
  const window = view.value;
  let index = 0;
  const step = () => {
    if (current !== generation) return;
    const frame = animation.frames[index]!;
    const { width: w, height: h } = context.canvas;
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, w, h);
    for (const [layer, image] of images.entries()) {
      context.drawImage(
        image,
        frame.column * CELL + window.x,
        animation.row * CELL + window.y,
        window.width,
        window.height,
        layers.value[layer]!.dx * props.scale,
        0,
        w,
        h,
      );
    }
    if (animation.frames.length < 2) return;
    timer = setTimeout(() => {
      index = (index + 1) % animation.frames.length;
      step();
    }, frame.ms);
  };
  step();
}

onMounted(() => void play());
// Compared by value: a new appearance object with the same look is not worth a restart.
watch(
  () => JSON.stringify([layers.value, props.animated, props.scale]),
  () => void play(),
  { flush: "post" },
);
onBeforeUnmount(() => {
  generation++;
  clearTimeout(timer);
});
</script>

<template>
  <canvas
    ref="canvas"
    class="hero-sprite"
    :width="width"
    :height="height"
    :role="label ? 'img' : undefined"
    :aria-label="label || undefined"
    :aria-hidden="label ? undefined : 'true'"
    data-testid="hero-sprite"
    :data-layers="layers.length"
  />
</template>

<style scoped>
.hero-sprite {
  display: block;
  flex: none;
  image-rendering: pixelated;
}
</style>

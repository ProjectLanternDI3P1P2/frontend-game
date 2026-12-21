<script setup lang="ts">
/**
 * On-screen directional pad: the keyboard is not the only way to play
 * (ADR-FE-015), and it is the only way on a touch screen.
 */
import type { Direction } from "../types";
import UiPixelIcon from "~/shared/ui/UiPixelIcon.vue";

defineProps<{ disabled?: boolean }>();
defineEmits<{ move: [direction: Direction] }>();

const buttons: { direction: Direction; label: string }[] = [
  { direction: "north", label: "Move north" },
  { direction: "west", label: "Move west" },
  { direction: "east", label: "Move east" },
  { direction: "south", label: "Move south" },
];
</script>

<template>
  <fieldset class="dungeon-controls">
    <legend class="visually-hidden">Movement</legend>
    <button
      v-for="button in buttons"
      :key="button.direction"
      type="button"
      :class="[
        'dungeon-controls__button',
        `dungeon-controls__button--${button.direction}`,
      ]"
      :aria-label="button.label"
      :disabled="disabled"
      @click="$emit('move', button.direction)"
    >
      <UiPixelIcon class="dungeon-controls__arrow" name="back" />
    </button>
    <span class="dungeon-controls__hub" aria-hidden="true" />
  </fieldset>
</template>

<style scoped lang="scss">
// A cross of pixel keys around a stone hub, big enough for a thumb.
.dungeon-controls {
  --key: 3.25rem;

  display: grid;
  grid-template-areas:
    ". north ."
    "west hub east"
    ". south .";
  grid-template-columns: repeat(3, var(--key));
  grid-template-rows: repeat(3, var(--key));
  gap: var(--pixel);
  min-inline-size: 0;
  margin: 0;
  padding: var(--pixel);
  border: 0;
  touch-action: manipulation;

  &__hub {
    grid-area: hub;
    margin: var(--space-2);
    background: color-mix(in srgb, var(--color-surface-base) 85%, transparent);
    box-shadow: var(--frame-subtle);
  }

  &__button {
    display: grid;
    place-items: center;
    border: 0;
    background-color: color-mix(in srgb, var(--color-surface-overlay) 92%, transparent);
    box-shadow:
      inset 0 var(--pixel) rgb(255 255 255 / 14%),
      inset 0 calc(-1 * var(--pixel)) rgb(0 0 0 / 35%),
      var(--frame-strong);
    color: var(--color-text-primary);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;

    &:active:not(:disabled) {
      background-color: var(--color-accent);
      box-shadow: var(--frame-accent);
      color: var(--color-text-inverse);
      translate: 0 1px;
    }

    &:focus-visible {
      outline-offset: 4px;
    }

    &:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    @each $direction, $turn in (west: 0deg, north: 90deg, east: 180deg, south: 270deg) {
      &--#{$direction} {
        grid-area: $direction;

        .dungeon-controls__arrow {
          rotate: $turn;
        }
      }
    }
  }

  &__arrow {
    inline-size: 1.5rem;
    block-size: 1.5rem;
  }
}
</style>

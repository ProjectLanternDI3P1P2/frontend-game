<script setup lang="ts">
/**
 * A hall of the dungeon, drawn with its own bricks and slabs, for a hero to stand in: the
 * menus show the place the player is about to enter. Purely decorative. What is slotted
 * stands at the bottom, on the floor.
 *
 * `--hall-pixel` sets the size of one pixel of the art: keep it whole.
 */
defineProps<{ torches?: boolean }>();
</script>

<template>
  <div class="dungeon-hall">
    <template v-if="torches">
      <span class="dungeon-hall__torch" aria-hidden="true" />
      <span class="dungeon-hall__torch dungeon-hall__torch--right" aria-hidden="true" />
    </template>
    <slot />
  </div>
</template>

<style scoped lang="scss">
.dungeon-hall {
  --hall-pixel: 4px;
  --hall-floor: 34; // Height of the floor, in pixels of the art.
  --hall-light-x: 50%;

  position: relative;
  display: grid;
  align-items: end;
  justify-items: center;
  overflow: hidden;
  // The light of a lantern in steps, as in the dungeon; then the floor over the wall.
  background:
    radial-gradient(
      ellipse calc(70 * var(--hall-pixel)) calc(56 * var(--hall-pixel)) at
        var(--hall-light-x) calc(100% - 32 * var(--hall-pixel)),
      transparent 55%,
      rgb(16 13 20 / 28%) 55% 78%,
      rgb(16 13 20 / 50%) 78% 100%,
      rgb(16 13 20 / 68%) 100%
    ),
    url("~/assets/dongeon/floor.png") 50%
      calc(100% + (64 - var(--hall-floor)) * var(--hall-pixel)) /
      calc(64 * var(--hall-pixel)) repeat-x,
    url("~/assets/dongeon/wall.png") 50%
      calc(100% - var(--hall-floor) * var(--hall-pixel)) / calc(96 * var(--hall-pixel));
  image-rendering: pixelated;

  &__torch {
    position: absolute;
    inset-block-end: calc((var(--hall-floor) + 26) * var(--hall-pixel));
    inset-inline-start: calc(var(--hall-light-x) - 74 * var(--hall-pixel));
    inline-size: calc(32 * var(--hall-pixel));
    block-size: calc(32 * var(--hall-pixel));
    background: url("~/assets/dongeon/objects.png") calc(-128 * var(--hall-pixel))
      calc(-64 * var(--hall-pixel)) / calc(320 * var(--hall-pixel))
      calc(480 * var(--hall-pixel));

    @include bp.motion-safe {
      animation: dungeon-hall-torch 0.7s steps(5) infinite;
    }

    &--right {
      inset-inline-start: calc(var(--hall-light-x) + 42 * var(--hall-pixel));
      animation-delay: -0.25s;
    }
  }
}

@keyframes dungeon-hall-torch {
  to {
    background-position-x: calc(-288 * var(--hall-pixel));
  }
}
</style>

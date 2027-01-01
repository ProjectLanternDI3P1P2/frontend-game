<script setup lang="ts">
/** One cell of the icon sheet (`itemLooks.ts`). Decorative: its name is written beside it. */
import type { IconCell } from "../itemLooks";

withDefaults(
  defineProps<{
    icon: IconCell;
    /** Screen pixels for one pixel of the art. */
    scale?: number;
  }>(),
  { scale: 2 },
);
</script>

<template>
  <span
    class="item-icon"
    :style="`--column:${icon.column};--row:${icon.row};--scale:${scale}`"
    aria-hidden="true"
  />
</template>

<style scoped lang="scss">
.item-icon {
  --cell: calc(24px * min(var(--scale), var(--icon-max-scale, var(--scale))));

  display: inline-block;
  flex: none;
  inline-size: var(--cell);
  block-size: var(--cell);
  background: url("~/assets/items/icons.png") calc(-1 * var(--column) * var(--cell))
    calc(-1 * var(--row) * var(--cell)) / calc(6 * var(--cell)) calc(21 * var(--cell));
  image-rendering: pixelated;
  background-repeat: no-repeat;
}
</style>

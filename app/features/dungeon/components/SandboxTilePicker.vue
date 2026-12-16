<script setup lang="ts">
import { ref, watch } from "vue";
import { contains, step, type DecodedFloor } from "../dungeonMap";
import { directionForKey, type Viewport } from "../dungeonRules";
import type { Position } from "../types";

const props = defineProps<{
  camera: Position;
  hero: Position;
  viewport: Viewport & { tile: number };
  floor: DecodedFloor;
}>();

const emit = defineEmits<{ tile: [position: Position] }>();

// One tab stop for the whole grid. Only move the cursor while the picker has focus.
const cursor = ref(props.hero);
watch(
  () => props.camera,
  () => {
    cursor.value = props.hero;
  },
);

function moveCursor(event: KeyboardEvent) {
  const direction = directionForKey(event.code);
  if (!direction) return;
  event.preventDefault();
  event.stopPropagation();
  const next = step(cursor.value, direction);
  const { x, y } = props.camera;
  const { columns, rows } = props.viewport;
  if (next.x < x || next.x >= x + columns || next.y < y || next.y >= y + rows) return;
  if (contains(props.floor, next)) cursor.value = next;
}

function pickTile(event: MouseEvent) {
  // A native button also fires click for Enter, Space and assistive technology.
  if (event.detail === 0) {
    emit("tile", cursor.value);
    return;
  }
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const { tile } = props.viewport;
  const position = {
    x: props.camera.x + Math.floor((event.clientX - box.left) / tile),
    y: props.camera.y + Math.floor((event.clientY - box.top) / tile),
  };
  if (contains(props.floor, position)) emit("tile", position);
}
</script>

<template>
  <button
    type="button"
    class="sandbox-tile-picker"
    :aria-label="`Spawn at tile ${cursor.x}, ${cursor.y}. Use arrow keys to select a tile.`"
    :style="{ '--column': cursor.x - camera.x, '--row': cursor.y - camera.y }"
    @mousedown.prevent
    @keydown="moveCursor"
    @click="pickTile"
  />
</template>

<style scoped>
.sandbox-tile-picker {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: crosshair;
}

/* The button sits behind the world, but its keyboard cursor must be visible above it. */
.sandbox-tile-picker:focus-visible::after {
  content: "";
  position: absolute;
  z-index: 1;
  left: calc(var(--column) * var(--tile));
  top: calc(var(--row) * var(--tile));
  width: var(--tile);
  height: var(--tile);
  outline: 3px solid var(--color-focus-ring);
  outline-offset: -3px;
  pointer-events: none;
}
</style>

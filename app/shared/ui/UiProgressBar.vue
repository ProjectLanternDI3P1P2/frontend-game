<script lang="ts">
export enum ProgressTone {
  ACCENT = "accent",
  SUCCESS = "success",
  DANGER = "danger",
  ARCANE = "arcane",
}
</script>

<script setup lang="ts">
withDefaults(
  defineProps<{
    value: number;
    max?: number;
    label?: string;
    tone?: ProgressTone;
    showValue?: boolean;
    framed?: boolean;
  }>(),
  { max: 100, label: "", tone: ProgressTone.ACCENT, showValue: false, framed: false },
);
</script>

<template>
  <div
    class="ui-progress"
    :class="['ui-progress--' + tone, { 'ui-progress--framed': framed }]"
  >
    <div v-if="label || showValue" class="ui-progress__heading">
      <span v-if="label">{{ label }}</span
      ><span v-if="showValue">{{ Math.round((value / max) * 100) }}%</span>
    </div>
    <progress
      class="ui-progress__track"
      :aria-label="label || 'Progress'"
      :max="max"
      :value="value"
    />
  </div>
</template>

<style scoped lang="scss">
.ui-progress {
  display: grid;
  gap: var(--space-2);
}
.ui-progress__heading {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}
.ui-progress__track {
  --progress-fill: var(--color-accent);
  display: block;
  appearance: none;
  width: 100%;
  height: var(--space-3);
  overflow: hidden;
  border: 0;
  background-color: var(--progress-track-color, var(--color-surface-base));
}
.ui-progress__track::-webkit-progress-bar {
  background-color: transparent;
}
.ui-progress__track::-webkit-progress-value {
  background-color: var(--progress-fill);
  transition: width var(--duration-slow) var(--easing-standard);
}
.ui-progress__track::-moz-progress-bar {
  background-color: var(--progress-fill);
}
.ui-progress--framed .ui-progress__track {
  height: var(--progress-track-height, calc(3 * var(--pixel)));
  margin: var(--pixel);
  inline-size: calc(100% - 2 * var(--pixel));
  background-color: var(--color-surface-sunken);
  box-shadow: var(--frame-subtle);
}
.ui-progress--framed .ui-progress__track::-webkit-progress-bar {
  background-color: var(--color-surface-sunken);
}
.ui-progress--success .ui-progress__track {
  --progress-fill: var(--color-success);
}
.ui-progress--danger .ui-progress__track {
  --progress-fill: var(--color-danger);
}
.ui-progress--arcane .ui-progress__track {
  --progress-fill: var(--color-arcane);
}
</style>

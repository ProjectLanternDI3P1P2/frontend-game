<script lang="ts">
import { resolveComponent } from "vue";

export enum ButtonVariant {
  PRIMARY = "primary",
  SECONDARY = "secondary",
  GHOST = "ghost",
  DANGER = "danger",
  SUCCESS = "success",
}

export enum ButtonSize {
  SM = "sm",
  MD = "md",
  LG = "lg",
}

export enum ButtonType {
  BUTTON = "button",
  SUBMIT = "submit",
  RESET = "reset",
}
</script>

<script setup lang="ts">
/**
 * ADR-FE-009 / ADR-FE-010 — Reusable presentational control.
 * One responsibility, typed props, explicit events, no HTTP call, no business
 * rule. Styled with BEM class names built from design tokens.
 */
const props = withDefaults(
  defineProps<{
    variant?: ButtonVariant;
    size?: ButtonSize;
    type?: ButtonType;
    disabled?: boolean;
    /** Renders a busy state and blocks interaction without removing the button. */
    busy?: boolean;
    fullWidth?: boolean;
    /** Where it leads: rendered as a link that looks like a button. */
    to?: string;
    external?: boolean;
  }>(),
  {
    variant: ButtonVariant.PRIMARY,
    size: ButtonSize.MD,
    type: ButtonType.BUTTON,
    disabled: false,
    busy: false,
    fullWidth: false,
    to: undefined,
    external: false,
  },
);

defineEmits<{ click: [event: MouseEvent] }>();

const tag = props.to === undefined ? "button" : resolveComponent("NuxtLink");
</script>

<template>
  <component
    :is="tag"
    class="ui-button"
    :class="[
      'ui-button--' + variant,
      'ui-button--' + size,
      { 'ui-button--busy': busy, 'ui-button--full-width': fullWidth },
    ]"
    v-bind="
      to === undefined
        ? { type, disabled: disabled || busy, 'aria-busy': busy }
        : { to, external }
    "
    @click="$emit('click', $event)"
  >
    <span v-if="busy" class="ui-button__spinner" aria-hidden="true" />
    <span v-else-if="$slots.icon" class="ui-button__icon" aria-hidden="true">
      <slot name="icon" />
    </span>
    <span class="ui-button__label"><slot /></span>
  </component>
</template>

<style scoped lang="scss">
// A pixel key: a notched frame, a lit top edge and a dark lower edge it sinks into.
.ui-button {
  --ui-button-face: var(--color-surface-overlay);
  --ui-button-edge: var(--color-border-strong);
  --ui-button-text: var(--color-text-primary);

  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-height: 2.75rem; // ADR-FE-015: comfortable pointer target.
  margin: var(--pixel);
  padding: var(--space-2) var(--space-5);
  border: 0;
  background-color: var(--ui-button-face);
  box-shadow:
    inset 0 var(--pixel) rgb(255 255 255 / 22%),
    inset 0 calc(-1 * var(--pixel)) rgb(0 0 0 / 28%),
    0 calc(-1 * var(--pixel)) var(--ui-button-edge),
    0 var(--pixel) var(--ui-button-edge),
    calc(-1 * var(--pixel)) 0 var(--ui-button-edge),
    var(--pixel) 0 var(--ui-button-edge);
  color: var(--ui-button-text);
  font-family: var(--font-family-display);
  font-size: 1.25rem;
  letter-spacing: 0.01em;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color var(--duration-fast) var(--easing-standard),
    filter var(--duration-fast) var(--easing-standard);

  &:hover:not(:disabled) {
    color: var(--ui-button-text);
    filter: brightness(1.12);
  }

  &:active:not(:disabled) {
    translate: 0 2px;
    filter: brightness(0.94);
  }

  &:focus-visible {
    outline-offset: 6px;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  &--primary {
    --ui-button-face: var(--color-accent);
    --ui-button-edge: var(--color-accent-shade);
    --ui-button-text: var(--color-text-inverse);
  }

  &--ghost {
    --ui-button-face: transparent;
    --ui-button-edge: var(--color-border-strong);

    box-shadow: var(--frame-subtle);

    &:hover:not(:disabled) {
      background-color: var(--color-surface-overlay);
      box-shadow: var(--frame-strong);
      filter: none;
    }
  }

  &--danger {
    --ui-button-face: var(--color-danger-strong);
    --ui-button-edge: var(--color-danger);
  }

  &--success {
    --ui-button-face: var(--color-success);
    --ui-button-edge: var(--color-success-strong);
    --ui-button-text: var(--color-text-inverse);
  }

  &--busy {
    cursor: progress;
  }

  &--sm {
    min-height: 2.25rem;
    padding: var(--space-1) var(--space-4);
    font-size: 1.125rem;
  }

  &--lg {
    min-height: 3.5rem;
    padding: var(--space-3) var(--space-5);
    font-size: 1.625rem;
  }

  &--full-width {
    width: calc(100% - 2 * var(--pixel));
  }

  &__icon {
    display: inline-flex;
  }

  &__spinner {
    width: 1em;
    height: 1em;
    border: 2px solid currentcolor;
    border-right-color: transparent;
    border-radius: var(--radius-pill);
    animation: ui-button-spin var(--duration-slow) linear infinite;
  }

  &__label {
    line-height: 1.1;
  }
}

@keyframes ui-button-spin {
  to {
    transform: rotate(1turn);
  }
}
</style>

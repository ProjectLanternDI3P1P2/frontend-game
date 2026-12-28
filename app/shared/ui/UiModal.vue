<script lang="ts">
import { onBeforeUnmount, onMounted } from "vue";

export enum ModalSize {
  SM = "sm",
  MD = "md",
  LG = "lg",
}
</script>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    title?: string;
    /** Accessible name when the dialog renders its own heading instead of `title`. */
    label?: string;
    size?: ModalSize;
    closeOnBackdrop?: boolean;
    closeOnEscape?: boolean;
    showCloseButton?: boolean;
    dialogClass?: string;
    bodyClass?: string;
    /** Keep the dialog's content mounted while a child dialog is open. */
    suspended?: boolean;
    /** Keep the modal frame and header fixed; a child owns scrolling. */
    scrollBody?: boolean;
  }>(),
  {
    title: "",
    label: "",
    size: ModalSize.MD,
    closeOnBackdrop: true,
    closeOnEscape: true,
    showCloseButton: true,
    dialogClass: "",
    bodyClass: "",
    suspended: false,
    scrollBody: true,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  close: [];
}>();
const close = () => {
  emit("update:modelValue", false);
  emit("close");
};
const onKeydown = (event: KeyboardEvent) => {
  if (
    props.modelValue &&
    !props.suspended &&
    props.closeOnEscape &&
    event.key === "Escape"
  )
    close();
};

onMounted(() => window.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));
</script>

<template>
  <Teleport to="body">
    <div v-if="modelValue" v-show="!suspended" class="ui-modal" role="presentation">
      <button
        v-if="closeOnBackdrop"
        class="ui-modal__backdrop"
        type="button"
        aria-label="Close dialog"
        @click="close"
      />
      <dialog
        class="ui-modal__dialog"
        :class="[
          'ui-modal__dialog--' + size,
          dialogClass,
          { 'ui-modal__dialog--fixed-body': !scrollBody },
        ]"
        :aria-label="title || label"
        :open="modelValue"
        tabindex="-1"
      >
        <header
          v-if="title || $slots.header || showCloseButton"
          class="ui-modal__header"
        >
          <h2 v-if="title" class="ui-modal__title">{{ title }}</h2>
          <slot name="header" />
          <UiIconButton v-if="showCloseButton" label="Close dialog" @click="close"
            >×</UiIconButton
          >
        </header>
        <div
          class="ui-modal__body"
          :class="[bodyClass, { 'ui-modal__body--fixed': !scrollBody }]"
        >
          <slot />
        </div>
        <footer v-if="$slots.footer" class="ui-modal__footer">
          <slot name="footer" />
        </footer>
      </dialog>
    </div>
  </Teleport>
</template>

<style scoped lang="scss">
.ui-modal {
  position: fixed;
  z-index: var(--z-overlay);
  inset: 0;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  padding: var(--space-4);
  background-color: rgb(16 13 20 / 78%);
}
.ui-modal__backdrop {
  position: absolute;
  inset: 0;
  border: 0;
  background: transparent;
  cursor: default;
}
.ui-modal__dialog {
  position: relative;
  z-index: var(--z-content);
  display: flex;
  flex-direction: column;
  width: min(100%, var(--ui-modal-width, 34rem));
  max-height: min(42rem, 100%);
  min-block-size: 0;
  overflow: hidden;
  border: 0;
  padding: 0;
  background-color: var(--color-surface-raised);
  box-shadow: var(--frame-strong), var(--shadow-lg);
  color: var(--color-text-primary);
}
.ui-modal__dialog--sm {
  max-width: 25rem;
}
.ui-modal__dialog--lg {
  max-width: 48rem;
}
.ui-modal__dialog--fixed-body {
  display: flex;
  height: min(42rem, calc(100dvh - var(--space-8)));
  flex-direction: column;
  overflow: hidden;
}
.ui-modal__header,
.ui-modal__footer {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-4) var(--space-5);
}
.ui-modal__header {
  padding-bottom: 0;
}
.ui-modal__footer {
  justify-content: flex-end;
  padding-top: 0;
}
.ui-modal__title {
  margin: 0;
  font-size: var(--font-size-xl);
}
.ui-modal__body {
  min-block-size: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: var(--space-5);
}
.ui-modal__body--fixed {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  overflow: hidden;
}
</style>

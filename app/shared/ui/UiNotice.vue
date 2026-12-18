<script setup lang="ts">
import { IconButtonSize } from "./UiIconButton.vue";

withDefaults(
  defineProps<{
    title?: string;
    tone?: NoticeTone;
    dismissible?: boolean;
  }>(),
  { title: "", tone: NoticeTone.INFO, dismissible: false },
);

defineEmits<{ dismiss: [] }>();
</script>

<script lang="ts">
export enum NoticeTone {
  INFO = "info",
  SUCCESS = "success",
  WARNING = "warning",
  DANGER = "danger",
}
</script>

<template>
  <section
    class="ui-notice"
    :class="'ui-notice--' + tone"
    :role="tone === NoticeTone.DANGER ? 'alert' : 'status'"
  >
    <div class="ui-notice__content">
      <strong v-if="title">{{ title }}</strong>
      <div><slot /></div>
    </div>
    <UiIconButton
      v-if="dismissible"
      label="Close message"
      :size="IconButtonSize.SM"
      @click="$emit('dismiss')"
      >×</UiIconButton
    >
  </section>
</template>

<style scoped lang="scss">
.ui-notice {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  margin: var(--pixel);
  padding: var(--space-3) var(--space-4);
  background-color: var(--color-surface-overlay);
  box-shadow: var(--frame-strong);
}
.ui-notice__content {
  display: grid;
  gap: var(--space-1);
}
.ui-notice--success {
  box-shadow: var(--frame-success);
}
.ui-notice--warning {
  box-shadow: var(--frame-accent);
}
.ui-notice--danger {
  box-shadow: var(--frame-danger);
}
</style>

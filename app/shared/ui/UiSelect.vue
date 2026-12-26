<script lang="ts">
import { computed } from "vue";

export type SelectOption = {
  label: string;
  value: string | number;
  disabled?: boolean;
};
</script>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    modelValue: string | number | undefined;
    options: SelectOption[];
    label?: string;
    hint?: string;
    error?: string;
    id?: string;
    name?: string;
    placeholder?: string;
    disabled?: boolean;
    required?: boolean;
  }>(),
  {
    label: "",
    hint: "",
    error: "",
    id: "",
    name: "",
    placeholder: "",
    disabled: false,
    required: false,
  },
);

const emit = defineEmits<{ "update:modelValue": [value: string] }>();

// Native v-model also marks the selected option in server-rendered HTML.
const selection = computed({
  get: () => props.modelValue ?? "",
  set: (value) => emit("update:modelValue", String(value)),
});
</script>

<template>
  <label
    class="ui-select"
    :class="{ 'ui-select--error': error, 'ui-select--disabled': disabled }"
    :for="id"
  >
    <span v-if="label" class="ui-select__label"
      >{{ label }} <span v-if="required" aria-hidden="true">*</span></span
    >
    <select
      :id="id"
      v-model="selection"
      :name="name"
      :disabled="disabled"
      :required="required"
      :aria-invalid="Boolean(error)"
      :aria-describedby="
        hint || error ? (id ? id + '-description' : undefined) : undefined
      "
    >
      <option v-if="placeholder" value="" disabled>{{ placeholder }}</option>
      <option
        v-for="option in options"
        :key="String(option.value)"
        :value="option.value"
        :disabled="option.disabled"
      >
        {{ option.label }}
      </option>
    </select>
    <span
      v-if="error || hint"
      :id="id ? id + '-description' : undefined"
      class="ui-select__hint"
      >{{ error || hint }}</span
    >
  </label>
</template>

<style scoped lang="scss">
.ui-select {
  display: grid;
  gap: var(--space-2);
}
.ui-select__label {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
}
.ui-select select {
  width: calc(100% - 2 * var(--pixel));
  min-height: 2.75rem;
  margin: var(--pixel);
  border: 0;
  padding-inline: var(--space-3);
  background-color: var(--color-surface-sunken);
  box-shadow: var(--frame-strong);
  cursor: pointer;
}
.ui-select__hint {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}
.ui-select--error select {
  box-shadow: var(--frame-danger);
}
.ui-select--error .ui-select__hint {
  color: var(--color-danger);
}
.ui-select--disabled {
  opacity: 0.55;
}
</style>

<script lang="ts">
export enum InputType {
  TEXT = "text",
  EMAIL = "email",
  PASSWORD = "password",
  NUMBER = "number",
  SEARCH = "search",
}
</script>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    modelValue: string | number;
    label?: string;
    hint?: string;
    error?: string;
    id?: string;
    type?: InputType;
    placeholder?: string;
    name?: string;
    autocomplete?: string;
    autocapitalize?: string;
    spellcheck?: boolean;
    normalize?: (value: string) => string;
    maxLength?: number;
    disabled?: boolean;
    required?: boolean;
  }>(),
  {
    label: "",
    hint: "",
    error: "",
    id: "",
    type: InputType.TEXT,
    placeholder: "",
    name: "",
    autocomplete: "",
    autocapitalize: undefined,
    spellcheck: undefined,
    normalize: undefined,
    maxLength: undefined,
    disabled: false,
    required: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string | number];
  blur: [];
}>();

function update(event: Event) {
  const input = event.target as HTMLInputElement;
  if (props.normalize) {
    const value = props.normalize(input.value);
    if (value !== input.value) input.value = value;
  }
  emit("update:modelValue", input.value);
}
</script>

<template>
  <label
    class="ui-input"
    :class="{ 'ui-input--error': error, 'ui-input--disabled': disabled }"
    :for="id"
  >
    <span v-if="label" class="ui-input__label"
      >{{ label }} <span v-if="required" aria-hidden="true">*</span></span
    >
    <span class="ui-input__control">
      <span v-if="$slots.prefix" class="ui-input__adornment"
        ><slot name="prefix"
      /></span>
      <input
        :id="id"
        :value="modelValue"
        :type="type"
        :placeholder="placeholder"
        :name="name"
        :autocomplete="autocomplete"
        :autocapitalize="autocapitalize"
        :spellcheck="spellcheck"
        :maxlength="maxLength"
        :disabled="disabled"
        :required="required"
        :aria-invalid="Boolean(error)"
        :aria-describedby="
          hint || error ? (id ? id + '-description' : undefined) : undefined
        "
        @input="update"
        @blur="$emit('blur')"
      />
      <span v-if="$slots.suffix" class="ui-input__adornment"
        ><slot name="suffix"
      /></span>
    </span>
    <span
      v-if="error || hint"
      :id="id ? id + '-description' : undefined"
      class="ui-input__hint"
    >
      {{ error || hint }}
    </span>
  </label>
</template>

<style scoped lang="scss">
.ui-input {
  display: grid;
  gap: var(--space-2);
  color: var(--color-text-primary);
}
.ui-input__label {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
}
.ui-input__control {
  display: flex;
  align-items: center;
  min-height: 2.75rem;
  margin: var(--pixel);
  background-color: var(--color-surface-sunken);
  box-shadow: var(--frame-strong);

  &:focus-within {
    box-shadow: var(--frame-accent);
  }
}
.ui-input input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  padding: var(--space-2) var(--space-3);
  background: transparent;
}
.ui-input input::placeholder {
  color: var(--color-text-muted);
  opacity: 0.75;
}
.ui-input__adornment {
  display: inline-flex;
  padding-inline: var(--space-3);
  color: var(--color-text-muted);
}
.ui-input__hint {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}
.ui-input--error .ui-input__control {
  box-shadow: var(--frame-danger);
}
.ui-input--error .ui-input__hint {
  color: var(--color-danger);
}
.ui-input--disabled {
  opacity: 0.55;
}
</style>

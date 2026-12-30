<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from "vue";
import UiAvatar, { AvatarSize } from "./UiAvatar.vue";
import UiButton, { ButtonSize, ButtonVariant } from "./UiButton.vue";

const props = defineProps<{
  username: string;
  profileTo: string;
  external: boolean;
  busy: boolean;
}>();
const emit = defineEmits<{ signOut: [] }>();

const route = useRoute();
const open = ref(false);
const menu = useTemplateRef<HTMLElement>("menu");
const trigger = useTemplateRef<InstanceType<typeof UiButton>>("trigger");
const menuId = useId();
const name = computed(() => props.username.trim() || "Account");
const links = computed(() => [
  { to: props.profileTo, label: "My profile" },
  { to: `${props.profileTo}/statistics`, label: "My hero statistics" },
  { to: `${props.profileTo}/achievements`, label: "Achievements" },
]);

function closeAndRestoreFocus() {
  open.value = false;
  (trigger.value?.$el as HTMLButtonElement | undefined)?.focus();
}

function closeOnEscape(event: KeyboardEvent) {
  if (event.key !== "Escape" || !open.value) return;
  event.preventDefault();
  event.stopPropagation();
  closeAndRestoreFocus();
}

function signOut() {
  closeAndRestoreFocus();
  emit("signOut");
}

watch(open, (visible, _, onCleanup) => {
  if (!visible) return;
  function closeIfOutside(event: Event) {
    if (event.target instanceof Node && !menu.value?.contains(event.target)) {
      open.value = false;
    }
  }
  document.addEventListener("pointerdown", closeIfOutside);
  document.addEventListener("focusin", closeIfOutside);
  document.addEventListener("keydown", closeOnEscape);
  onCleanup(() => {
    document.removeEventListener("pointerdown", closeIfOutside);
    document.removeEventListener("focusin", closeIfOutside);
    document.removeEventListener("keydown", closeOnEscape);
  });
});

watch(
  () => route.fullPath,
  () => {
    open.value = false;
  },
);
</script>

<template>
  <div ref="menu" class="account-menu">
    <UiButton
      ref="trigger"
      class="account-menu__trigger"
      :variant="ButtonVariant.GHOST"
      :size="ButtonSize.SM"
      :busy="busy"
      :aria-label="username ? `Account menu for ${name}` : 'Account menu'"
      :aria-expanded="open"
      :aria-controls="menuId"
      @click="open = !open"
    >
      <span class="account-menu__identity">
        <UiAvatar
          class="account-menu__avatar"
          :name="name"
          :size="AvatarSize.SM"
          :status="null"
          aria-hidden="true"
        />
        <span class="account-menu__name" :title="name">{{ name }}</span>
        <span class="account-menu__caret" aria-hidden="true" />
      </span>
    </UiButton>

    <div v-show="open" :id="menuId" class="account-menu__panel">
      <nav class="account-menu__links" aria-label="Account shortcuts">
        <NuxtLink
          v-for="item in links"
          :key="item.to"
          :to="item.to"
          :external="external"
          class="account-menu__item navigation-link"
          @click="closeAndRestoreFocus"
        >
          {{ item.label }}
        </NuxtLink>
      </nav>
      <div class="account-menu__session">
        <button
          type="button"
          class="account-menu__item navigation-link"
          @click="signOut"
        >
          Sign out
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.account-menu {
  position: relative;

  &__identity {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  &__avatar {
    inline-size: 1.25rem;
    block-size: 1.25rem;
    border-radius: var(--radius-sm);
  }

  &__name {
    max-inline-size: clamp(2.5rem, 17vw, 9rem);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__caret {
    flex: none;
    inline-size: 0.4rem;
    block-size: 0.4rem;
    margin-block-start: -0.15rem;
    border: solid currentcolor;
    border-width: 0 2px 2px 0;
    rotate: 45deg;
  }

  &__trigger[aria-expanded="true"] {
    --ui-button-text: var(--color-text-highlight);

    background-color: var(--color-surface-overlay);
    box-shadow: var(--frame-strong);

    .account-menu__caret {
      margin-block-start: 0.15rem;
      rotate: 225deg;
    }
  }

  &__panel {
    position: absolute;
    z-index: 1;
    inset-block-start: calc(100% + var(--space-2));
    inset-inline-end: 0;
    inline-size: min(14rem, calc(100vw - 2 * var(--layout-gutter)));
    max-block-size: calc(100dvh - 7rem);
    overflow: auto;
    padding: var(--space-2);
    background-color: var(--color-surface-raised);
    box-shadow: var(--frame-strong), var(--shadow-lg);
  }

  &__links {
    display: grid;
  }

  &__session {
    margin-block-start: var(--space-1);
    padding-block-start: var(--space-1);
    border-block-start: var(--pixel) solid var(--color-border-subtle);
  }

  &__item {
    inline-size: 100%;
    font-family: var(--font-family-body);
    font-size: var(--font-size-sm);
    text-align: start;

    &:focus-visible {
      outline-offset: -2px;
    }
  }

  button.account-menu__item {
    border: 0;
    background: transparent;
    cursor: pointer;

    &:hover {
      background-color: var(--color-surface-overlay);
    }
  }
}

@media (max-width: 26rem) {
  .account-menu {
    &__identity {
      gap: var(--space-1);
    }

    &__name {
      max-inline-size: 3rem;
    }
  }
}

@media (max-width: 23rem) {
  .account-menu__name {
    display: none;
  }
}
</style>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import UiButton, { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";
import UiInput, { InputType } from "~/shared/ui/UiInput.vue";
import UiSelect from "~/shared/ui/UiSelect.vue";
import UiModal, { ModalSize } from "~/shared/ui/UiModal.vue";
import { rarityTone } from "../inventoryRules";
import type { ActiveMarketplaceListing } from "../types";

const props = defineProps<{
  listings: ActiveMarketplaceListing[];
  status: "idle" | "loading" | "ready" | "error";
}>();
const emit = defineEmits<{ close: []; refresh: [] }>();
const content = ref<HTMLElement | null>(null);
const search = ref("");
const order = ref("default");
const orders = [
  { label: "Listing order", value: "default" },
  { label: "Lowest price", value: "asc" },
  { label: "Highest price", value: "desc" },
];
const priceFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const results = computed(() => {
  const term = search.value.trim().toLowerCase();
  const matches = props.listings.filter((item) =>
    [item.itemName, item.category, item.rarity].some((text) =>
      text.toLowerCase().includes(term),
    ),
  );
  if (order.value === "default") return matches;
  const direction = order.value === "asc" ? 1 : -1;
  return matches.sort((a, b) => direction * (a.price - b.price));
});

// UiModal teleports outside the inert board. Keep keyboard navigation in its dialog.
function onKeydown(event: KeyboardEvent) {
  if (event.key !== "Tab") return;
  const dialog = content.value?.closest("dialog");
  if (!dialog) return;
  const controls = dialog.querySelectorAll<HTMLElement>(
    "button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex='0']",
  );
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (!first || !last) return;
  const active = document.activeElement;
  if (
    !dialog.contains(active) ||
    active === dialog ||
    active === (event.shiftKey ? first : last)
  ) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}

onMounted(() => {
  content.value?.closest("dialog")?.focus();
  window.addEventListener("keydown", onKeydown);
});
onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));
</script>

<template>
  <UiModal
    :model-value="true"
    title="Marketplace"
    :size="ModalSize.LG"
    :scroll-body="false"
    dialog-class="marketplace-dialog"
    @close="emit('close')"
  >
    <div ref="content" class="marketplace">
      <div v-if="status === 'ready' && listings.length" class="marketplace__filters">
        <UiInput
          id="market-search"
          :type="InputType.SEARCH"
          label="Search listings"
          placeholder="Item, category or rarity"
          :model-value="search"
          @update:model-value="search = String($event)"
        />
        <UiSelect id="market-sort" v-model="order" label="Sort by" :options="orders" />
      </div>
      <p v-if="status === 'loading'" role="status">Loading listings…</p>
      <p v-else-if="status === 'error'" role="alert">
        The marketplace could not be loaded.
      </p>
      <p v-else-if="!listings.length" role="status">No active listings available.</p>
      <template v-else>
        <p v-if="!results.length" role="status">
          No matching listings. Try a different search.
        </p>
        <template v-else>
          <p role="status">
            {{ results.length }} of {{ listings.length }} active
            {{ listings.length === 1 ? "listing" : "listings" }}
          </p>
          <ul class="marketplace__list" aria-label="Active listings" tabindex="0">
            <li
              v-for="item in results"
              :key="item.id"
              :style="{
                '--rarity': 'var(--color-rarity-' + rarityTone(item.rarity) + ')',
              }"
            >
              <div>
                <h3>{{ item.itemName }}</h3>
                <span class="marketplace__rarity">{{ item.rarity }}</span> ·
                {{ item.category }}
              </div>
              <dl>
                <div>
                  <dt>Quantity</dt>
                  <dd>{{ item.quantity }}</dd>
                </div>
                <div>
                  <dt>Price</dt>
                  <dd class="marketplace__price">
                    {{ priceFormat.format(item.price) }}
                  </dd>
                </div>
              </dl>
            </li>
          </ul>
        </template>
      </template>
    </div>
    <template #footer>
      <UiButton
        :size="ButtonSize.SM"
        :variant="ButtonVariant.SECONDARY"
        :busy="status === 'loading'"
        @click="emit('refresh')"
        >{{ status === "error" ? "Try again" : "Refresh" }}</UiButton
      >
      <UiButton :size="ButtonSize.SM" @click="emit('close')">Back to dungeon</UiButton>
    </template>
  </UiModal>
</template>

<style scoped lang="scss">
// Only the listings scroll on a full-height screen. Keep the controls reachable in landscape.
:global(.ui-modal__dialog.marketplace-dialog) {
  width: min(100%, 46rem);
  padding: 0;
}
:global(.marketplace-dialog .ui-modal__footer) {
  flex-wrap: wrap;
  gap: var(--space-2);
}
@media (max-width: 540px), (max-height: 560px) {
  :global(.marketplace-dialog .ui-modal__header),
  :global(.marketplace-dialog .ui-modal__body),
  :global(.marketplace-dialog .ui-modal__footer) {
    padding: var(--space-3);
  }
  :global(.marketplace-dialog .ui-modal__title) {
    font-size: var(--font-size-lg);
  }
}
.marketplace {
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  overflow-wrap: anywhere;
  gap: var(--space-3);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);

  p,
  h3,
  dl,
  dd {
    margin: 0;
  }

  &__filters {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-3);
  }

  &__list {
    display: grid;
    gap: var(--space-2);
    list-style: none;
    overflow-y: auto;
    min-height: 0;
    overscroll-behavior: contain;
    padding: 0;
    margin: 0;
    &:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: -2px;
    }
  }

  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border-inline-start: 3px solid var(--rarity);
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-overlay);
    overflow-wrap: anywhere;
  }

  h3 {
    color: var(--color-text-primary);
    font-size: var(--font-size-md);
    margin-block-end: var(--space-1);
  }

  &__rarity {
    color: var(--color-text-primary);
  }
  dl {
    display: flex;
    gap: var(--space-5);
    text-align: end;
  }
  dt {
    font-size: var(--font-size-xs);
  }
  dd {
    color: var(--color-text-primary);
    font-size: var(--font-size-lg);
    font-variant-numeric: tabular-nums;
  }
  &__price {
    color: var(--color-text-highlight);
    font-weight: 700;
    min-width: 7ch;
  }

  @media (max-height: 560px) {
    overflow-y: auto;
    &__list {
      overflow: visible;
      min-height: auto;
    }
  }
  @media (max-width: 540px) {
    li,
    &__filters {
      grid-template-columns: 1fr;
    }
    dl {
      width: 100%;
      justify-content: space-between;
      text-align: start;
    }
  }
}
</style>

<script setup lang="ts">
/**
 * Hero inventory screen (US-INV-01, 05, 06, 07, 08, 09): the hero wearing its equipment,
 * the bag as a grid of squares, and the item picked in it.
 * Data and actions come through `useHeroInventory`, which goes through `api/`.
 */
import { computed, nextTick, ref, shallowRef, useId, watch } from "vue";
import DungeonHall from "~/components/DungeonHall.vue";
import type { HeroSheet } from "~/features/player/types";
import UiButton from "~/shared/ui/UiButton.vue";
import UiNotice from "~/shared/ui/UiNotice.vue";
import { ButtonSize, ButtonVariant, NoticeTone } from "~/shared/ui/ui.types";
import { useHeroInventory } from "../composables/useHeroInventory";
import { equipmentSlots } from "../equipmentSlots";
import {
  availableActions,
  defaultSlot,
  drinkBlockReason,
  flaskCharges,
  isFull,
  type HeroGaugeLevels,
} from "../inventoryRules";
import { itemIcon } from "../itemLooks";
import {
  InventoryAction,
  InventoryLoadStatus,
  type DrinkPotion,
  type InventoryItem,
} from "../types";
import EquippedHero from "./EquippedHero.vue";
import HeroEquipmentSlots from "./HeroEquipmentSlots.vue";
import HeroEffect from "./HeroEffect.vue";
import InventoryItemDetail from "./InventoryItemDetail.vue";
import ItemSlot from "./ItemSlot.vue";

const props = defineProps<{
  heroId: string;
  /** Who wears the equipment; drawn with the default look while it is unknown. */
  hero?: Pick<HeroSheet, "name" | "classCode" | "appearance"> | null;
  /** Keep the portrait and worn slots in view while the bag scrolls. */
  fixedEquipment?: boolean;
  /** Given during a run only: potions can be drunk, and nothing leads out of the page. */
  drink?: DrinkPotion;
  /** Potions of the run whose last drink has no known outcome. */
  unconfirmedDrinks?: InventoryItem[];
  /** The hero's gauges during a run: a potion that would do nothing is shown blocked. */
  gauges?: HeroGaugeLevels | null;
}>();

const emit = defineEmits<{ equipmentChanged: [] }>();

const {
  status,
  stale,
  inventory,
  errorMessage,
  pendingItemId,
  feedback,
  retry,
  equip,
  unequip,
  remove,
  drink: drinkWith,
} = useHeroInventory(() => props.heroId);

const items = computed(() => inventory.value?.items ?? []);
const consumables = computed(() => inventory.value?.consumables ?? []);
const allItems = computed<InventoryItem[]>(() => [
  ...items.value,
  ...consumables.value,
]);
const isEmpty = computed(
  () =>
    status.value === InventoryLoadStatus.EMPTY ||
    (status.value === InventoryLoadStatus.READY && allItems.value.length === 0),
);

const equipped = computed(() => items.value.filter((item) => item.isEquipped));
watch(
  () =>
    status.value === InventoryLoadStatus.READY
      ? equipped.value
          .map(({ id }) => id)
          .sort((first, second) => first.localeCompare(second))
          .join(",")
      : status.value === InventoryLoadStatus.EMPTY
        ? ""
        : undefined,
  (current, previous) => {
    if (current !== undefined && previous !== undefined && current !== previous) {
      emit("equipmentChanged");
    }
  },
);
const equipment = computed(() => equipmentSlots(equipped.value));

/**
 * The two bags Reward counts apart: the potions, vials included, and everything else. What
 * is worn has left its square but still takes it: it is drawn faint.
 */
const bags = computed(() => {
  const inSlots = new Set(equipment.value.map(({ item }) => item?.id));
  const capacity = inventory.value?.capacity;
  return [
    {
      id: "inventory-equipment",
      title: "Equipment and items",
      items: items.value.filter(({ id }) => !inSlots.has(id)),
      worn: items.value.filter(({ id }) => inSlots.has(id)),
      usage: capacity?.items,
      full: "The bag is full: remove an item before picking up new equipment.",
    },
    {
      id: "inventory-potions",
      title: "Potions",
      items: consumables.value,
      worn: [],
      usage: capacity?.potions,
      full: "The potion bag is full: use or remove a potion to make room.",
    },
  ].map((bag) => ({
    ...bag,
    free: bag.usage ? Math.max(bag.usage.limit - bag.usage.used, 0) : 0,
  }));
});

// --- Picking and acting --------------------------------------------------------------------

const pickedId = ref<string | null>(null);
const picked = computed(
  () => allItems.value.find(({ id }) => id === pickedId.value) ?? null,
);
const inventoryPane = ref<HTMLElement | null>(null);
const bagsPane = ref<HTMLElement | null>(null);
const detailPane = ref<HTMLElement | null>(null);
const itemTrigger = shallowRef<HTMLButtonElement | null>(null);
const choosingJewelrySlot = ref(false);
const jewelryPromptId = useId();
const jewelrySlots = computed(() =>
  (picked.value?.compatibleSlots ?? [])
    .filter(({ name }) => name === "JEWELRY_1" || name === "JEWELRY_2")
    .sort((first, second) => first.name.localeCompare(second.name)),
);
const jewelryTargets = computed(() =>
  choosingJewelrySlot.value ? jewelrySlots.value.map(({ name }) => name) : undefined,
);

function selectItem(item: InventoryItem, event: MouseEvent) {
  if (props.fixedEquipment) {
    itemTrigger.value =
      event.currentTarget instanceof HTMLButtonElement ? event.currentTarget : null;
    if (pickedId.value === item.id) {
      closeItemDetails();
      return;
    }
    feedback.value = null;
  }
  pickedId.value = item.id;
}

function selectedTile() {
  if (itemTrigger.value?.isConnected) return itemTrigger.value;
  if (!pickedId.value) return;
  // Equipping or unequipping moves an item to a new tile.
  return inventoryPane.value?.querySelector<HTMLButtonElement>(
    `button[data-inventory-item-id="${CSS.escape(pickedId.value)}"]`,
  );
}

function closeItemDetails() {
  const tile = selectedTile();
  pickedId.value = null;
  (tile ?? bagsPane.value)?.focus({ preventScroll: true });
  itemTrigger.value = null;
}

watch(
  [picked, itemTrigger, detailPane],
  ([item, , panel], _, onCleanup) => {
    if (!props.fixedEquipment || !item || !panel?.isConnected) return;
    const tile = selectedTile();
    if (!tile) return;
    const bag = bagsPane.value;

    if (panel.showPopover && !panel.matches(":popover-open")) panel.showPopover();
    const margin = 12;
    const gap = 6;
    function place() {
      if (!tile || !panel) return;
      const anchor = tile.getBoundingClientRect();
      if (bag?.contains(tile)) {
        const bounds = bag.getBoundingClientRect();
        if (anchor.bottom <= bounds.top || anchor.top >= bounds.bottom) {
          dismiss();
          return;
        }
      }

      const scale = Math.min(
        1,
        (window.innerHeight - 2 * margin) / Math.max(1, panel.offsetHeight),
      );
      const width = panel.offsetWidth * scale;
      const height = panel.offsetHeight * scale;
      const card = panel.querySelector<HTMLElement>(".inventory-item--card");
      const left = Math.max(
        margin,
        Math.min(
          anchor.left - (card?.offsetLeft ?? 0) * scale,
          window.innerWidth - width - margin,
        ),
      );
      const below = anchor.bottom + gap - (card?.offsetTop ?? 0) * scale;
      const above = anchor.top - gap - height;
      const requestedTop =
        below + height > window.innerHeight - margin && above >= margin ? above : below;
      const top = Math.max(
        margin,
        Math.min(requestedTop, window.innerHeight - height - margin),
      );
      panel.style.setProperty("--item-details-scale", String(scale));
      panel.style.setProperty("--item-details-left", `${left}px`);
      panel.style.setProperty("--item-details-top", `${top}px`);
    }

    function dismiss() {
      pickedId.value = null;
      itemTrigger.value = null;
    }

    function dismissOutside(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element) || panel?.contains(target)) return;
      const tile = target.closest("button[data-inventory-item-id]");
      if (tile && inventoryPane.value?.contains(tile)) return;
      dismiss();
    }

    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") closeItemDetails();
    }

    place();
    const observer = new ResizeObserver(place);
    observer.observe(tile);
    observer.observe(panel);
    bag?.addEventListener("scroll", place);
    window.addEventListener("resize", place);
    document.addEventListener("click", dismissOutside, true);
    document.addEventListener("keydown", dismissOnEscape);
    onCleanup(() => {
      observer.disconnect();
      bag?.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
      document.removeEventListener("click", dismissOutside, true);
      document.removeEventListener("keydown", dismissOnEscape);
    });
  },
  { flush: "post" },
);

const isConsumable = (item: InventoryItem) => consumables.value.includes(item);
const isLocked = (item: InventoryItem) =>
  stale.value || (pendingItemId.value !== null && pendingItemId.value !== item.id);

/** The burst on the hero once a piece is put on: a new key plays it again. */
const effectKey = ref(0);

async function onEquip(item: InventoryItem, slotId: string) {
  if (await equip(item, slotId)) effectKey.value++;
}

function openJewelryPicker() {
  choosingJewelrySlot.value = true;
}

watch(
  choosingJewelrySlot,
  (choosing, _, onCleanup) => {
    const pane = inventoryPane.value;
    if (!choosing || !pane) return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      void closeJewelryPicker();
    }

    pane.addEventListener("keydown", closeOnEscape);
    onCleanup(() => pane.removeEventListener("keydown", closeOnEscape));
    pane.querySelector<HTMLButtonElement>("[data-equipment-slot]")?.focus({
      preventScroll: true,
    });
  },
  { flush: "post" },
);

async function closeJewelryPicker() {
  choosingJewelrySlot.value = false;
  await nextTick();
  selectedTile()?.focus({ preventScroll: true });
}

async function equipJewelry(slotKey: string) {
  const item = picked.value;
  const slot = jewelrySlots.value.find(({ name }) => name === slotKey);
  if (!choosingJewelrySlot.value || !item || !slot) return;
  void closeJewelryPicker();
  await onEquip(item, slot.id);
  if (pickedId.value === item.id && document.activeElement === document.body) {
    selectedTile()?.focus({ preventScroll: true });
  }
}

/** Why this potion cannot be drunk now; null out of a run. */
const drinkBlock = (item: InventoryItem) =>
  props.drink && isConsumable(item)
    ? drinkBlockReason(item, props.gauges ?? null)
    : null;

function onDrink(item: InventoryItem) {
  if (props.drink) void drinkWith(item, props.drink);
}

/** The last unit may be gone with its square: the player must still be able to try again. */
const goneUnconfirmed = computed(() =>
  (props.unconfirmedDrinks ?? []).filter(
    ({ id }) => !allItems.value.some((item) => item.id === id),
  ),
);

/** Double click: the obvious thing to do with the item, never its removal. */
function act(item: InventoryItem) {
  if (pendingItemId.value || stale.value) return;
  const actions = availableActions(
    item,
    isConsumable(item),
    Boolean(props.drink) && !drinkBlock(item),
  );
  const slot = defaultSlot(item, allItems.value);
  if (actions.includes(InventoryAction.DRINK)) onDrink(item);
  else if (actions.includes(InventoryAction.UNEQUIP)) void unequip(item);
  else if (actions.includes(InventoryAction.EQUIP) && slot) void onEquip(item, slot.id);
}
</script>

<template>
  <div
    class="hero-inventory"
    :class="{ 'hero-inventory--fixed-equipment': fixedEquipment }"
  >
    <p
      v-if="status === InventoryLoadStatus.LOADING"
      class="hero-inventory__status"
      aria-live="polite"
      aria-atomic="true"
    >
      Opening the bag…
    </p>

    <UiNotice
      v-else-if="status === InventoryLoadStatus.ERROR"
      :tone="NoticeTone.DANGER"
      :class="{ 'scroll-pane': fixedEquipment }"
      title="The inventory could not be loaded"
    >
      <p>{{ errorMessage }}</p>
      <UiButton :variant="ButtonVariant.SECONDARY" @click="retry">Try again</UiButton>
    </UiNotice>

    <div
      v-else
      ref="inventoryPane"
      class="hero-inventory__layout"
      :role="choosingJewelrySlot ? 'dialog' : undefined"
      :aria-label="choosingJewelrySlot ? 'Choose a jewelry slot' : undefined"
      :aria-describedby="choosingJewelrySlot ? jewelryPromptId : undefined"
    >
      <section class="hero-inventory__hero" aria-label="Worn equipment">
        <DungeonHall class="hero-inventory__hall" torches>
          <slot name="portrait-heading" />
          <EquippedHero
            :fit="fixedEquipment"
            :class-code="hero?.classCode"
            :appearance="hero?.appearance"
            :equipped="
              status === InventoryLoadStatus.READY ||
              status === InventoryLoadStatus.EMPTY
                ? equipped
                : undefined
            "
            :label="`${hero?.name ?? 'The hero'}, wearing the equipment below`"
          >
            <HeroEffect v-if="effectKey" :key="effectKey" />
          </EquippedHero>
        </DungeonHall>
        <HeroEquipmentSlots
          class="hero-inventory__worn"
          :slots="equipment"
          :selected-id="picked?.id"
          :pending-item-id="pendingItemId"
          :target-slots="jewelryTargets"
          @select="selectItem"
          @act="!fixedEquipment && act($event)"
          @choose="equipJewelry"
        />
        <p v-if="drink && !isEmpty" class="hero-inventory__next-fight">
          Your next fight uses this equipment.
        </p>
      </section>

      <div
        ref="bagsPane"
        class="hero-inventory__bags"
        :class="{ 'scroll-pane': fixedEquipment }"
        :inert="choosingJewelrySlot"
        :tabindex="fixedEquipment ? 0 : undefined"
        :role="fixedEquipment ? 'region' : undefined"
        :aria-label="fixedEquipment ? 'Inventory bags' : undefined"
      >
        <p
          v-if="fixedEquipment && !picked && feedback"
          class="hero-inventory__feedback"
          :class="`hero-inventory__feedback--${feedback.tone}`"
          aria-live="polite"
        >
          {{ feedback.message }}
        </p>
        <UiNotice
          v-if="stale"
          :tone="NoticeTone.WARNING"
          title="Inventory could not be refreshed"
        >
          <p>These items may be out of date. Refresh before making another change.</p>
          <UiButton :variant="ButtonVariant.SECONDARY" @click="retry"
            >Refresh inventory</UiButton
          >
        </UiNotice>

        <UiNotice
          v-for="item in goneUnconfirmed"
          :key="item.id"
          :tone="NoticeTone.WARNING"
          :title="`${item.name} may have been drunk`"
        >
          <p>
            It is no longer in the bag, but we do not know if your hero got its effect.
            Trying again is safe.
          </p>
          <UiButton
            :variant="ButtonVariant.SECONDARY"
            :busy="pendingItemId === item.id"
            :disabled="isLocked(item)"
            @click="onDrink(item)"
            >Try again</UiButton
          >
        </UiNotice>

        <p v-if="isEmpty" class="hero-inventory__status">
          This bag is empty. Loot from chests and enemies will appear here.
        </p>
        <section v-for="bag in bags" :key="bag.id" :aria-labelledby="bag.id">
          <header class="hero-inventory__bag-header">
            <h2 :id="bag.id">{{ bag.title }}</h2>
            <p
              v-if="bag.usage"
              :class="{ 'hero-inventory__count--full': isFull(bag.usage) }"
            >
              {{ bag.usage.used }} / {{ bag.usage.limit }}
            </p>
          </header>
          <p
            v-if="bag.usage && isFull(bag.usage)"
            class="hero-inventory__full"
            aria-live="polite"
          >
            {{ bag.full }}
          </p>
          <ul class="hero-inventory__grid">
            <li v-for="item in bag.items" :key="item.id">
              <ItemSlot
                :item="item"
                :selected="item.id === picked?.id"
                :busy="item.id === pendingItemId"
                :block-reason="drinkBlock(item)"
                :max-quantity="flaskCharges(item, hero?.classCode)"
                @select="selectItem(item, $event)"
                @act="!fixedEquipment && act(item)"
              />
            </li>
            <li v-for="item in bag.worn" :key="item.id" aria-hidden="true">
              <ItemSlot :ghost="itemIcon(item)" />
            </li>
            <li v-for="index in bag.free" :key="`free-${index}`" aria-hidden="true">
              <ItemSlot />
            </li>
          </ul>
        </section>
      </div>

      <div v-if="choosingJewelrySlot" class="hero-inventory__jewelry-picker">
        <div class="hero-inventory__jewelry-prompt">
          <p :id="jewelryPromptId">Click a jewelry slot to equip this item.</p>
          <UiButton
            :size="ButtonSize.SM"
            :variant="ButtonVariant.SECONDARY"
            @click="closeJewelryPicker"
            >Cancel</UiButton
          >
        </div>
      </div>

      <Teleport to="body" :disabled="!fixedEquipment">
        <div
          v-if="
            !choosingJewelrySlot &&
            (picked || (!fixedEquipment && (!isEmpty || feedback)))
          "
          ref="detailPane"
          class="hero-inventory__detail"
          :class="{ 'hero-inventory__detail--floating': fixedEquipment }"
          :popover="fixedEquipment ? 'manual' : undefined"
          :role="fixedEquipment ? 'region' : undefined"
          :aria-label="fixedEquipment ? 'Item details' : undefined"
        >
          <InventoryItemDetail
            v-if="picked"
            :key="picked.id"
            :item="picked"
            :is-consumable="isConsumable(picked)"
            :all-items="allItems"
            :compare-equipment="fixedEquipment"
            :jewelry-slots="fixedEquipment ? jewelrySlots : undefined"
            :busy="pendingItemId === picked.id"
            :locked="isLocked(picked)"
            :in-run="Boolean(drink)"
            :drink-block-reason="drinkBlock(picked)"
            @equip="(slotId) => onEquip(picked!, slotId)"
            @pick-slot="openJewelryPicker"
            @unequip="unequip(picked!)"
            @remove="remove(picked!)"
            @drink="onDrink(picked!)"
            @close="closeItemDetails"
          />
          <p v-else-if="!fixedEquipment && !isEmpty" class="hero-inventory__status">
            Pick an item to see what it does. A double click equips
            {{ drink ? "or drinks it" : "it" }}.
          </p>
          <p
            class="hero-inventory__feedback"
            :class="feedback && `hero-inventory__feedback--${feedback.tone}`"
            aria-live="polite"
          >
            {{ feedback?.message }}
          </p>
        </div>
      </Teleport>
    </div>
  </div>
</template>

<style scoped lang="scss">
.hero-inventory {
  display: grid;
  min-inline-size: 0;
  container-type: inline-size;
  gap: var(--space-5);

  &__status {
    color: var(--color-text-muted);
  }

  &__layout {
    display: grid;
    gap: var(--space-5);

    @container (min-width: 39rem) {
      grid-template: "hero bags" auto "detail bags" 1fr / minmax(12rem, 0.9fr) minmax(
          0,
          1.2fr
        );
      gap: var(--space-5) var(--space-6);
    }
  }

  &__hero {
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong);

    @container (min-width: 39rem) {
      grid-area: hero;
    }
  }

  &__hall {
    block-size: clamp(6.5rem, 26dvh, 16rem);
    padding-block-end: clamp(0rem, 2dvh, 2rem);

    @container (max-width: 38rem) {
      block-size: clamp(4.5rem, 16dvh, 8rem);
      grid-template: minmax(0, 1fr) / minmax(0, 1fr);
      align-items: center;
      padding-block-end: 0;

      :deep(.equipped-hero:not(.equipped-hero--fit)),
      :deep(.equipped-hero:not(.equipped-hero--fit) canvas) {
        max-block-size: 100%;
      }
      :deep(canvas) {
        object-fit: contain;
      }
    }
  }

  &__worn {
    padding: var(--space-4);
  }

  &__next-fight {
    padding: 0 var(--space-4) var(--space-4);
    color: var(--color-text-muted);
    text-align: center;
  }

  &__bags {
    display: grid;
    align-content: start;
    gap: var(--space-5);

    @container (min-width: 39rem) {
      grid-area: bags;
    }
  }

  &__bag-header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-4);
    margin-block-end: var(--space-3);

    h2 {
      font-size: var(--font-size-lg);
    }

    p {
      color: var(--color-text-muted);
      font-family: var(--font-family-display);
      font-size: var(--font-size-lg);
      font-variant-numeric: tabular-nums;
    }

    .hero-inventory__count--full {
      color: var(--color-danger);
    }
  }

  &__full {
    margin-block-end: var(--space-3);
    color: var(--color-danger);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(3.5rem, 1fr));
    gap: var(--pixel);
    margin: var(--pixel);
    padding: var(--space-2);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong);
    list-style: none;
  }

  &__detail {
    display: grid;
    align-content: start;
    gap: var(--space-3);
    margin: var(--pixel);
    padding: var(--space-4);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-subtle);

    @container (min-width: 39rem) {
      grid-area: detail;
      align-self: start;
      margin: 0;
    }
  }

  &__feedback {
    &:empty {
      display: none;
    }

    &--success {
      color: var(--color-success);
    }
    &--warning {
      color: var(--color-text-highlight);
    }
    &--danger {
      color: var(--color-danger);
    }
  }
}

.hero-inventory__detail--floating {
  position: fixed;
  z-index: var(--z-overlay);
  inset: auto;
  inset-block-start: var(--item-details-top, 12px);
  inset-inline-start: var(--item-details-left, 12px);
  inline-size: min(23rem, calc(100vw - 24px));
  max-inline-size: none;
  max-block-size: none;
  margin: 0;
  border: 0;
  padding: 0;
  gap: var(--space-2);
  overflow: visible;
  container-type: inline-size;
  background: transparent;
  box-shadow: none;
  color: var(--color-text-primary);
  pointer-events: none;
  scale: var(--item-details-scale, 1);
  transform-origin: top left;

  &:has(.inventory-item-detail--compare) {
    inline-size: min(37rem, calc(100vw - 24px));
  }

  :deep(.inventory-item),
  :deep(.inventory-item-reference) {
    pointer-events: auto;
    filter: drop-shadow(var(--shadow-md));
  }

  :deep(.inventory-item__slot-picker .ui-select__label) {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .hero-inventory__feedback {
    order: 1;
    padding: var(--space-2);
    background: var(--color-surface-sunken);
  }
}

.hero-inventory--fixed-equipment {
  display: flex;
  min-block-size: 0;
  flex-direction: column;
  container-type: size;
  gap: var(--space-2);

  .hero-inventory__layout {
    position: relative;
    flex: 1;
    min-block-size: 0;
    gap: var(--space-2);
    grid-template: "hero" auto "bags" minmax(0, 1fr) / minmax(0, 1fr);
  }

  .hero-inventory__hero {
    grid-area: hero;
    align-self: start;
    min-inline-size: 0;
  }

  .hero-inventory__hall {
    container-type: size;
  }

  .hero-inventory__bags {
    grid-area: bags;
    padding: var(--space-1);
  }

  .hero-inventory__jewelry-picker {
    position: absolute;
    z-index: 1;
    inset: 0;
    display: grid;
    container: jewelry-picker / size;
    grid-area: bags;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
    padding: var(--space-2);
    background: rgb(16 13 20 / 72%);
  }

  .hero-inventory__jewelry-prompt {
    display: grid;
    max-inline-size: 24rem;
    justify-items: center;
    gap: var(--space-2);
    padding: var(--space-3);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong), var(--shadow-md);
    text-align: center;
    overflow-wrap: anywhere;
  }

  @container jewelry-picker (height < 9rem) {
    .hero-inventory__jewelry-prompt {
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      padding: var(--space-2);
      font-size: var(--font-size-sm);
      line-height: 1.3;
      text-align: start;
    }
  }

  @container (width >= 39rem) or ((width >= 24rem) and (height < 15rem)) {
    .hero-inventory__layout {
      grid-template: "hero bags" minmax(0, 1fr) / minmax(9rem, 0.9fr) minmax(0, 1.2fr);
      gap: var(--space-5);
    }
  }

  @container (width >= 39rem) and (height >= 15rem) {
    .hero-inventory__hero {
      display: grid;
      block-size: min(100%, 22rem);
      grid-template-rows: minmax(0, 1fr) auto;
    }

    .hero-inventory__hall {
      block-size: auto;
      min-block-size: 0;
    }
  }

  @container (width < 39rem) or (height < 15rem) {
    .hero-inventory__hero {
      display: grid;
      grid-template-columns: minmax(4.5rem, 1fr) minmax(0, 2fr);
      align-items: center;
    }

    .hero-inventory__hall {
      align-self: stretch;
      block-size: clamp(3.5rem, 10dvh, 5rem);
      grid-template: minmax(0, 1fr) / minmax(0, 1fr);
      align-items: center;
      padding-block-end: 0;

      :deep(.hero-portrait-heading) {
        inset-block-start: 0;
        inset-inline-start: var(--space-1);
        max-inline-size: calc(100% - 2 * var(--space-1));
      }

      :deep(.hero-portrait-heading h2) {
        overflow: hidden;
        font-size: var(--font-size-sm);
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }

    .hero-inventory__worn {
      justify-self: center;
      inline-size: min(100%, 20rem);
      gap: var(--space-1);
      padding: var(--space-1);

      :deep(.item-slot__icon) {
        scale: 0.75;
      }

      :deep(.hero-equipment-slots__label) {
        max-inline-size: 100%;
        overflow: hidden;
        font-size: 0.6875rem;
        text-overflow: ellipsis;
      }
    }
  }

  @container (height < 10rem) {
    .hero-inventory__hall {
      block-size: clamp(2.5rem, 55cqh, 3.5rem);
    }

    .hero-inventory__worn :deep(.hero-equipment-slots__label) {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
  }
}
</style>

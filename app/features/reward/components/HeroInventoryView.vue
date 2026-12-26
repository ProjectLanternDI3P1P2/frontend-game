<script setup lang="ts">
/**
 * Hero inventory screen (US-INV-01, 05, 06, 07, 08, 09): the hero wearing its equipment,
 * the bag as a grid of squares, and the item picked in it.
 * Data and actions come through `useHeroInventory`, which goes through `api/`.
 */
import { computed, ref, watch } from "vue";
import DungeonHall from "~/components/DungeonHall.vue";
import type { HeroSheet } from "~/features/player/types";
import UiButton from "~/shared/ui/UiButton.vue";
import UiNotice from "~/shared/ui/UiNotice.vue";
import { ButtonVariant, NoticeTone } from "~/shared/ui/ui.types";
import { useHeroInventory } from "../composables/useHeroInventory";
import {
  availableActions,
  defaultSlot,
  drinkBlockReason,
  flaskCharges,
  isFull,
  slotLabel,
  type HeroGaugeLevels,
} from "../inventoryRules";
import { itemIcon, type IconCell } from "../itemLooks";
import {
  FeedbackTone,
  InventoryAction,
  InventoryLoadStatus,
  type DrinkPotion,
  type InventoryItem,
} from "../types";
import EquippedHero from "./EquippedHero.vue";
import HeroEffect from "./HeroEffect.vue";
import InventoryItemDetail from "./InventoryItemDetail.vue";
import ItemSlot from "./ItemSlot.vue";

const props = defineProps<{
  playerId: string;
  heroId: string;
  /** Who wears the equipment; drawn with the default look while it is unknown. */
  hero?: Pick<HeroSheet, "name" | "classCode" | "appearance"> | null;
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

const heroPath = computed(
  () =>
    `/players/${encodeURIComponent(props.playerId)}/heroes/${encodeURIComponent(props.heroId)}`,
);

/** The slots Reward knows, with the drawing an empty one shows. */
const EQUIPMENT_SLOTS: { name: string; ghost: IconCell }[] = [
  { name: "RIGHT_HAND", ghost: { column: 0, row: 0 } },
  { name: "LEFT_HAND", ghost: { column: 0, row: 5 } },
  { name: "BODY", ghost: { column: 4, row: 9 } },
  { name: "JEWELRY_1", ghost: { column: 0, row: 10 } },
  { name: "JEWELRY_2", ghost: { column: 0, row: 11 } },
];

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
const equipment = computed(() =>
  EQUIPMENT_SLOTS.map((slot) => ({
    ...slot,
    label: slotLabel(slot.name),
    item: equipped.value.find((item) =>
      item.equippedSlots?.some(({ name }) => name === slot.name),
    ),
  })),
);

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
const isConsumable = (item: InventoryItem) => consumables.value.includes(item);
const isLocked = (item: InventoryItem) =>
  stale.value || (pendingItemId.value !== null && pendingItemId.value !== item.id);

/** The burst on the hero once a piece is put on: a new key plays it again. */
const effectKey = ref(0);

async function onEquip(item: InventoryItem, slotId: string) {
  await equip(item, slotId);
  if (feedback.value?.tone === FeedbackTone.SUCCESS) effectKey.value++;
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
  <div class="hero-inventory">
    <header v-if="!drink" class="hero-inventory__header">
      <h1 class="hero-inventory__title">Inventory</h1>
      <NuxtLink class="hero-inventory__back" :to="heroPath">Back to hero</NuxtLink>
    </header>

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
      title="The inventory could not be loaded"
    >
      <p>{{ errorMessage }}</p>
      <UiButton :variant="ButtonVariant.SECONDARY" @click="retry">Try again</UiButton>
    </UiNotice>

    <template v-else>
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

      <div class="hero-inventory__layout">
        <section class="hero-inventory__hero" aria-label="Worn equipment">
          <DungeonHall class="hero-inventory__hall" torches>
            <EquippedHero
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
          <ul class="hero-inventory__worn" aria-label="Equipment slots">
            <li v-for="slot in equipment" :key="slot.name">
              <ItemSlot
                :item="slot.item"
                :ghost="slot.ghost"
                :selected="slot.item?.id === picked?.id"
                :busy="slot.item?.id === pendingItemId"
                @select="pickedId = slot.item!.id"
                @act="act(slot.item!)"
              />
              <span class="hero-inventory__slot-name">
                {{ slot.label
                }}<span v-if="!slot.item" class="visually-hidden">: empty</span>
              </span>
            </li>
          </ul>
          <p v-if="drink && !isEmpty" class="hero-inventory__next-fight">
            Your next fight uses this equipment.
          </p>
        </section>

        <div class="hero-inventory__bags">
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
                  @select="pickedId = item.id"
                  @act="act(item)"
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

        <div class="hero-inventory__detail">
          <InventoryItemDetail
            v-if="picked"
            :key="picked.id"
            :item="picked"
            :is-consumable="isConsumable(picked)"
            :all-items="allItems"
            :busy="pendingItemId === picked.id"
            :locked="isLocked(picked)"
            :in-run="Boolean(drink)"
            :drink-block-reason="drinkBlock(picked)"
            @equip="(slotId) => onEquip(picked!, slotId)"
            @unequip="unequip(picked!)"
            @remove="remove(picked!)"
            @drink="onDrink(picked!)"
          />
          <p v-else-if="!isEmpty" class="hero-inventory__status">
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
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.hero-inventory {
  display: grid;
  gap: var(--space-5);

  &__header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2) var(--space-5);
  }

  &__title {
    font-size: var(--font-size-2xl);
  }

  &__back,
  &__status {
    color: var(--color-text-muted);
  }

  &__layout {
    display: grid;
    gap: var(--space-5);

    @include bp.from("lg") {
      grid-template: "hero bags" auto "detail bags" 1fr / 25rem minmax(0, 1fr);
      gap: var(--space-5) var(--space-6);
    }
  }

  &__hero {
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong);

    @include bp.from("lg") {
      grid-area: hero;
    }
  }

  &__hall {
    block-size: 20rem;
    padding-block-end: 2.5rem;
  }

  &__worn {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--space-2);
    margin: 0;
    padding: var(--space-4);
    list-style: none;

    li {
      display: grid;
      align-content: start;
      justify-items: center;
      gap: var(--space-1);
    }
  }

  &__next-fight {
    padding: 0 var(--space-4) var(--space-4);
    color: var(--color-text-muted);
    text-align: center;
  }

  &__slot-name {
    color: var(--color-text-muted);
    font-size: var(--font-size-xs);
    line-height: 1.2;
    text-align: center;
  }

  &__bags {
    display: grid;
    align-content: start;
    gap: var(--space-5);

    @include bp.from("lg") {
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

  // Squares that touch, in one stone frame.
  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(3.5rem, 1fr));
    gap: var(--pixel);
    margin: var(--pixel);
    padding: var(--space-2);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong);
    list-style: none;

    @include bp.from("lg") {
      grid-template-columns: repeat(10, minmax(0, 1fr));
    }
  }

  // On a phone the grid is long: what is picked stays at hand, under the thumb.
  &__detail {
    position: sticky;
    z-index: calc(var(--z-content) + 1);
    inset-block-end: var(--pixel);
    display: grid;
    align-content: start;
    gap: var(--space-3);
    margin: var(--pixel);
    padding: var(--space-4);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-subtle);

    @include bp.from("lg") {
      position: static;
      grid-area: detail;
      align-self: start;
      margin: 0;
      min-block-size: 14rem;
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
</style>

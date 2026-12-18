<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useInventoryApi } from "../api/inventoryApi";
import { describeClaimError } from "../inventoryRules";
import type { ChestLootInteraction } from "../types";
import UiButton from "~/shared/ui/UiButton.vue";
import UiModal from "~/shared/ui/UiModal.vue";
import { ButtonVariant } from "~/shared/ui/ui.types";

const props = defineProps<{
  interaction: ChestLootInteraction;
}>();

const inventoryApi = useInventoryApi();
const emit = defineEmits<{
  claimed: [elementId: string | number];
  retry: [];
  close: [];
  openBag: [];
}>();

const title = computed(() =>
  props.interaction.status === "success" ? "Chest loot" : "Opening chest",
);

type ClaimStatus = "idle" | "busy" | "done" | "error";
const claimStatus = ref<ClaimStatus>("idle");
const claimMessage = ref<string | null>(null);

// A new chest starts with nothing taken yet.
watch(
  () => props.interaction.chestElementId,
  () => {
    claimStatus.value = "idle";
    claimMessage.value = null;
  },
);

const canClaim = computed(
  () =>
    props.interaction.status === "success" &&
    !!props.interaction.result?.openerHeroId &&
    !props.interaction.result.alreadyClaimed &&
    !props.interaction.result.reservedForAnotherHero &&
    (props.interaction.result?.items.length ?? 0) > 0 &&
    claimStatus.value !== "done",
);

/** Puts the loot in the hero's bag. Reward is idempotent: a retry never gives twice. */
async function claim(): Promise<void> {
  const result = props.interaction.result;
  if (!canClaim.value || !result?.openerHeroId || claimStatus.value === "busy") return;
  const elementId = props.interaction.chestElementId;
  claimStatus.value = "busy";
  claimMessage.value = null;
  try {
    const claimed = await inventoryApi.claimChest(
      result.openerHeroId,
      result.dungeonRunId,
      result.chestId,
    );
    emit("claimed", elementId);
    if (props.interaction.chestElementId !== elementId) return;
    claimStatus.value = "done";
    claimMessage.value = claimed.alreadyEmpty
      ? "This chest was already emptied: its loot is in a bag."
      : "The loot is in your bag.";
  } catch (error) {
    if (props.interaction.chestElementId !== elementId) return;
    claimStatus.value = "error";
    claimMessage.value = describeClaimError(error);
  }
}
</script>

<template>
  <UiModal :model-value="true" :title="title" @close="$emit('close')">
    <output
      v-if="interaction.status === 'loading'"
      class="chest-loot__status"
      aria-label="Chest loot status"
      aria-live="polite"
    >
      Generating loot…
    </output>

    <div
      v-else-if="interaction.status === 'error'"
      class="chest-loot__error"
      role="alert"
    >
      <p>The chest could not be opened.</p>
      <p>{{ interaction.errorMessage }}</p>
    </div>

    <div v-else class="chest-loot__result">
      <p v-if="interaction.result?.alreadyClaimed" class="chest-loot__status">
        This chest has already been emptied.
      </p>
      <p
        v-else-if="interaction.result?.reservedForAnotherHero"
        class="chest-loot__status"
      >
        Only the player who opened this chest can take its loot.
      </p>
      <template v-else>
        <p v-if="interaction.result?.alreadyGenerated" class="chest-loot__recalled">
          This chest was already opened. Here is its saved loot.
        </p>
        <ul class="chest-loot__items" aria-label="Chest items">
          <li
            v-for="item in interaction.result?.items ?? []"
            :key="item.itemId"
            class="chest-loot__item"
          >
            <span>
              <strong>{{ item.name }}</strong>
              <small>{{ item.rarity }}</small>
            </span>
            <span aria-label="Quantity">×{{ item.quantity }}</span>
          </li>
        </ul>
        <p v-if="interaction.result?.items.length === 0" class="chest-loot__status">
          The chest is empty.
        </p>
      </template>
      <p
        v-if="claimMessage"
        class="chest-loot__claim"
        :class="{ 'chest-loot__claim--error': claimStatus === 'error' }"
        :role="claimStatus === 'error' ? 'alert' : 'status'"
      >
        {{ claimMessage }}
      </p>
    </div>

    <template v-if="interaction.status !== 'loading'" #footer>
      <UiButton
        v-if="interaction.status === 'error'"
        :variant="ButtonVariant.SECONDARY"
        @click="$emit('retry')"
        >Retry</UiButton
      >
      <UiButton
        v-if="canClaim"
        :variant="ButtonVariant.SUCCESS"
        :busy="claimStatus === 'busy'"
        :disabled="claimStatus === 'busy'"
        @click="claim"
        >Take the loot</UiButton
      >
      <UiButton
        v-if="claimStatus === 'done'"
        :variant="ButtonVariant.SECONDARY"
        @click="$emit('openBag')"
        >Open the bag</UiButton
      >
      <UiButton @click="$emit('close')">Close</UiButton>
    </template>
  </UiModal>
</template>
<style scoped lang="scss">
.chest-loot__status,
.chest-loot__error p,
.chest-loot__recalled {
  margin: 0;
}

.chest-loot__status {
  display: block;
}

.chest-loot__status,
.chest-loot__recalled {
  color: var(--color-text-muted);
}

.chest-loot__error {
  display: grid;
  gap: var(--space-2);
  color: var(--color-danger);
}

.chest-loot__result {
  display: grid;
  gap: var(--space-4);
}

.chest-loot__items {
  display: grid;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.chest-loot__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-3);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-sm);
  background: var(--color-surface-overlay);
}

.chest-loot__item > span:first-child {
  display: grid;
  gap: var(--space-1);
}

.chest-loot__claim {
  margin: 0;
  color: var(--color-success);
}

.chest-loot__claim--error {
  color: var(--color-danger);
}

.chest-loot__item small {
  color: var(--color-text-muted);
}
</style>

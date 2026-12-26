<script setup lang="ts">
import { useId } from "vue";
import { useRunRewards } from "../composables/useRunRewards";
import RunRewardSummary from "./RunRewardSummary.vue";

const props = defineProps<{
  runId: string | null | undefined;
  heroNames: ReadonlyMap<string, string>;
}>();

const titleId = useId();
const { state, load } = useRunRewards(() => props.runId);
</script>

<template>
  <section v-if="state.status !== 'idle'" :aria-labelledby="titleId">
    <h2 :id="titleId">Group rewards</h2>
    <output v-if="state.status === 'loading'" aria-label="Rewards status"
      >Loading rewards…</output
    >
    <p v-else-if="state.status === 'unavailable'" role="alert">Rewards unavailable.</p>
    <template v-else-if="state.status === 'participationUnavailable'">
      <p role="alert">Could not verify your participation right now.</p>
      <button type="button" @click="load">Retry</button>
    </template>
    <template v-else-if="state.status === 'error'">
      <p role="alert">Could not load the rewards.</p>
      <button type="button" @click="load">Retry</button>
    </template>
    <template v-else-if="state.status === 'success'">
      <p v-if="state.summary.distributions.length === 0">
        No group rewards for this run.
      </p>
      <RunRewardSummary v-else :summary="state.summary" :hero-names="heroNames" />
    </template>
  </section>
</template>

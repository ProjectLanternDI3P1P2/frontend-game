<script setup lang="ts">
import {
  PlayerHubClient,
  PlayerHubError,
  playerHubUrl,
} from "~/features/player/api/playerHub";
import type { GameSessionSnapshot } from "~/features/player/types";
definePageMeta({ layout: "default" });
useHead({ title: "Run" });
const route = useRoute();
const config = useRuntimeConfig();
const playerId = computed(() => String(route.params.playerId));
const sessionId = computed(() => String(route.params.sessionId));
const session = ref<GameSessionSnapshot | null>(null);
const error = ref("");
let hub: PlayerHubClient | null = null;
onMounted(async () => {
  try {
    hub = new PlayerHubClient(playerHubUrl(config.public.apiGatewayUrl), (snapshot) => {
      session.value = snapshot;
    });
    session.value = await hub.getSessionSnapshot(sessionId.value);
  } catch (cause) {
    error.value =
      cause instanceof PlayerHubError ? cause.message : "Unable to load the run.";
  }
});
onBeforeUnmount(() => void hub?.disconnect());
</script>

<template>
  <div class="run-placeholder scroll-pane">
    <h1>Run started</h1>
    <p v-if="error" role="alert">{{ error }}</p>
    <template v-else-if="session"
      ><p>Your dungeon is ready. The gameplay screen is coming next.</p>
      <dl>
        <dt>Session</dt>
        <dd>{{ session.sessionId }}</dd>
        <dt>Dungeon run</dt>
        <dd>{{ session.dungeonRunId }}</dd>
      </dl>
      <NuxtLink
        :to="`/players/${encodeURIComponent(playerId)}/play/lobbies/${encodeURIComponent(sessionId)}`"
        >Back to lobby</NuxtLink
      ></template
    >
    <p v-else>Loading run…</p>
  </div>
</template>

<style scoped lang="scss">
.run-placeholder {
  max-width: 48rem;
  color: var(--color-text-primary);
}
h1 {
  font-family: var(--font-family-display);
  text-transform: uppercase;
}
p,
dt,
dd {
  color: var(--color-text-muted);
}
dl {
  display: grid;
  grid-template-columns: 8rem 1fr;
  gap: var(--space-2);
  border: 1px solid var(--color-border-subtle);
  padding: var(--space-4);
  background: var(--color-surface-raised);
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
a {
  color: var(--color-text-highlight);
}
</style>

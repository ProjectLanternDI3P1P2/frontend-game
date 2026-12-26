<script setup lang="ts">
import { PLAY_PATH } from "~/features/player/lobbyClosure";
const route = useRoute();
await navigateTo(
  { path: PLAY_PATH, query: { hero: String(route.params.heroId), tab: "inventory" } },
  { replace: true },
);
</script>

<template><div /></template>

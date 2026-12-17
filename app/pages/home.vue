<script setup lang="ts">
import PlayerHomeView from "~/features/player/components/PlayerHomeView.vue";

definePageMeta({ alias: "/", fullBleed: true });
useHead({ title: "Play" });
</script>

<template>
  <PlayerHomeView />
</template>

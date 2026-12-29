<script setup lang="ts">
/**
 * ADR-FE-017: tells the user that the network is down, instead of letting each screen fail
 * on its own. The browser only knows about its own network, not about the Gateway.
 */
import { onBeforeUnmount, onMounted, ref } from "vue";
import UiNotice, { NoticeTone } from "./UiNotice.vue";

const offline = ref(false);
const update = () => {
  offline.value = !navigator.onLine;
};

onMounted(() => {
  update();
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
});
onBeforeUnmount(() => {
  window.removeEventListener("online", update);
  window.removeEventListener("offline", update);
});
</script>

<template>
  <div v-if="offline" class="ui-connection-notice">
    <UiNotice title="Connection lost" :tone="NoticeTone.WARNING">
      What you see may be out of date. Your actions will work again once you are back
      online.
    </UiNotice>
  </div>
</template>

<style scoped lang="scss">
.ui-connection-notice {
  position: fixed;
  inset-block-end: var(--space-3);
  inset-inline-start: var(--space-3);
  z-index: var(--z-toast);
  max-inline-size: min(32rem, calc(100% - 2 * var(--space-3)));
}
</style>

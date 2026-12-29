<script setup lang="ts">
/**
 * ADR-FE-003 — Entry point of the hybrid-rendered public site.
 */
const config = useRuntimeConfig();

useHead({
  // Every screen shares the entry's canonical URL. NUXT_PUBLIC_SITE_URL replaces the
  // production one of nuxt.config.ts.
  link: config.public.siteUrl
    ? [
        {
          rel: "canonical",
          href: `${config.public.siteUrl.replace(/\/+$/, "")}/`,
        },
      ]
    : [],
});
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <UiToastContainer />
  <UiConnectionNotice />
</template>

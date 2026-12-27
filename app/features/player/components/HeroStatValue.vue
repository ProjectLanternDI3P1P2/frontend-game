<script setup lang="ts">
import { computed } from "vue";
import type { EquipmentStatBreakdown } from "~/features/reward/inventoryRules";

const props = defineProps<{
  stat?: EquipmentStatBreakdown;
  fallback: number | string;
}>();

const statNumber = new Intl.NumberFormat("en", {
  maximumFractionDigits: 2,
  useGrouping: false,
});

const detail = computed<{ text: string; title?: string }[]>(() => {
  const stat = props.stat;
  if (!stat || (!stat.flat.length && !stat.percent.length)) return [];

  const base = { text: String(stat.base), title: "Base stat" };
  const flat = stat.flat.map(({ value, source }) => ({
    text: term(value),
    title: source,
  }));
  if (!stat.percent.length) return [{ text: "(" }, base, ...flat, { text: ")" }];

  const percent = stat.percent.map(({ value, source }) => ({
    text: term(value, "%"),
    title: source,
  }));
  return [
    { text: "((" },
    base,
    ...flat,
    { text: ") × (100%" },
    ...percent,
    { text: "))" },
  ];
});

function term(value: number, unit = ""): string {
  return ` ${value < 0 ? "−" : "+"} ${statNumber.format(Math.abs(value))}${unit}`;
}
</script>

<template>
  <span class="hero-stat-value">
    <span>{{ stat?.total ?? fallback }}</span
    >{{ detail.length ? " " : "" }}
    <small v-if="detail.length" class="hero-stat-value__detail">
      <span v-for="(part, index) in detail" :key="index" :title="part.title">{{
        part.text
      }}</span>
    </small>
  </span>
</template>

<style scoped lang="scss">
.hero-stat-value__detail {
  display: inline-block;
  max-inline-size: 100%;
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}
</style>

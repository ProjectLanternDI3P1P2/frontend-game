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

interface StatTerm {
  text: string;
  title?: string;
  tone?: "base" | "bonus" | "penalty";
}

const detail = computed<StatTerm[]>(() => {
  const stat = props.stat;
  if (!stat || (!stat.flat.length && !stat.percent.length)) return [];

  const base: StatTerm = { text: String(stat.base), title: "Base stat", tone: "base" };
  const flat = stat.flat.map(({ value, source }) => term(value, source));
  if (!stat.percent.length) return [{ text: "(" }, base, ...flat, { text: ")" }];

  const percent = stat.percent.map(({ value, source }) => term(value, source, "%"));
  return [
    { text: "((" },
    base,
    ...flat,
    { text: ") × (100%" },
    ...percent,
    { text: "))" },
  ];
});

function term(value: number, source: string, unit = ""): StatTerm {
  const negative = value < 0;
  return {
    text: ` ${negative ? "−" : "+"} ${statNumber.format(Math.abs(value))}${unit}`,
    title: source,
    tone: negative ? "penalty" : "bonus",
  };
}
</script>

<template>
  <span class="hero-stat-value">
    <span>{{ stat?.total ?? fallback }}</span
    >{{ detail.length ? " " : "" }}
    <small v-if="detail.length" class="hero-stat-value__detail">
      <span
        v-for="(part, index) in detail"
        :key="index"
        :class="part.tone ? `hero-stat-value__${part.tone}` : undefined"
        :title="part.title"
        >{{ part.text }}</span
      >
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

.hero-stat-value__base {
  color: var(--color-text-primary);
}

.hero-stat-value__bonus {
  color: var(--color-success);
}

.hero-stat-value__penalty {
  color: var(--color-danger);
}
</style>

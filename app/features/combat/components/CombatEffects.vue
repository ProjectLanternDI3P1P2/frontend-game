<script setup lang="ts">
/**
 * The active effects of a fighter: name, kind and turns left. Presentational: the Combat
 * service decides what is active, and an effect goes away when its snapshot drops it.
 */
import type { FighterEffect, FighterEffectKind } from "../types";

defineProps<{ effects: FighterEffect[]; owner: string }>();

// The glyph tells the kind without relying on the colour.
const KINDS: Record<FighterEffectKind, { glyph: string; label: string }> = {
  Buff: { glyph: "▲", label: "Buff" },
  Debuff: { glyph: "▼", label: "Debuff" },
  StatusEffect: { glyph: "●", label: "Status effect" },
};

// A kind added by the service before the screen knows it is shown as a status effect.
const kindOf = (effect: FighterEffect) => KINDS[effect.kind] ?? KINDS.StatusEffect;
const turnsLeft = (turns: number) => `${turns} ${turns === 1 ? "turn" : "turns"} left`;
</script>

<template>
  <ul class="combat-effects" :aria-label="`${owner} active effects`">
    <li
      v-for="effect in effects"
      :key="effect.id"
      class="combat-effects__item"
      :class="{
        'combat-effects__item--buff': effect.kind === 'Buff',
        'combat-effects__item--debuff': effect.kind === 'Debuff',
      }"
    >
      <span aria-hidden="true">{{ kindOf(effect).glyph }}</span>
      <span class="visually-hidden">{{ kindOf(effect).label }}:</span>
      {{ effect.name }}
      <small v-if="effect.remainingTurns !== null">{{
        turnsLeft(effect.remainingTurns)
      }}</small>
    </li>
  </ul>
</template>

<style scoped lang="scss">
.combat-effects {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;

  &__item {
    display: inline-flex;
    align-items: baseline;
    gap: var(--space-1);
    padding: 0 var(--space-2);
    border: 1px solid currentcolor;
    border-radius: var(--radius-pill);
    background: #fff;
    color: var(--palette-charcoal-700);
    font-size: var(--font-size-xs);

    &--buff {
      color: #1f6b3a;
    }

    &--debuff {
      color: var(--palette-blood-600);
    }
  }
}
</style>

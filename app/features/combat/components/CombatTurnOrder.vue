<script setup lang="ts">
/**
 * Who plays next: the rest of the round, as the service ordered it (fastest first), the
 * active fighter in front, then the next round, dimmed. Heroes wear their party colour in a
 * circle, monsters a violet square: a hero is never mistaken for an enemy.
 */
import type { PartyTone } from "../combatRules";
import { findCombatant, nextRoundOrder, partyTone } from "../combatRules";
import type { FightResponse } from "../types";

const props = defineProps<{
  fight: FightResponse;
  /** The turn shown while the events replay. */
  shownTurnId: string | null;
}>();

interface Slot {
  key: string;
  name: string;
  initial: string;
  tone: PartyTone | "monster";
  isActive: boolean;
}

function slotsOf(ids: readonly string[], round: "now" | "next"): Slot[] {
  return [...new Set(ids)].flatMap((id) => {
    const combatant = findCombatant(props.fight, id);
    if (!combatant) return [];
    const heroIndex = props.fight.heroes.indexOf(combatant);
    return [
      {
        key: `${round}-${id}`,
        name: round === "next" ? `${combatant.name}, next round` : combatant.name,
        initial: combatant.name.charAt(0),
        tone: heroIndex >= 0 ? partyTone(heroIndex) : "monster",
        isActive: round === "now" && id === props.shownTurnId,
      },
    ];
  });
}

const current = computed<Slot[]>(() => {
  const order = [...props.fight.upcomingTurns];
  // While replaying, the fighter on stage leads even if the service has moved on.
  if (props.shownTurnId && order[0] !== props.shownTurnId) {
    order.unshift(props.shownTurnId);
  }
  return slotsOf(order, "now");
});

const next = computed<Slot[]>(() => slotsOf(nextRoundOrder(props.fight), "next"));
</script>

<template>
  <ol class="turn-order" aria-label="Turn order">
    <li
      v-for="slot in current"
      :key="slot.key"
      class="turn-order__slot"
      :class="[
        'turn-order__slot--' + slot.tone,
        { 'turn-order__slot--active': slot.isActive },
      ]"
      :title="slot.name"
    >
      <span class="turn-order__badge" aria-hidden="true">{{ slot.initial }}</span>
      <span class="turn-order__name" :class="{ 'visually-hidden': !slot.isActive }">{{
        slot.name
      }}</span>
    </li>
    <li v-if="next.length" class="turn-order__divider" aria-hidden="true">Next</li>
    <li
      v-for="slot in next"
      :key="slot.key"
      class="turn-order__slot turn-order__slot--next"
      :class="'turn-order__slot--' + slot.tone"
      :title="slot.name"
    >
      <span class="turn-order__badge" aria-hidden="true">{{ slot.initial }}</span>
      <span class="visually-hidden">{{ slot.name }}</span>
    </li>
  </ol>
</template>

<style scoped lang="scss">
// The order of the round, left to right. The fighter who acts leads, on a lit plate with
// its name; the others are tokens. Heroes wear their party colour, monsters the arcane hue
// and a pair of horns: the shape tells the side even without the colour.
.turn-order {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: var(--pixel);
  padding: var(--space-2) var(--space-3);
  background-color: color-mix(in srgb, var(--color-surface-base) 90%, transparent);
  box-shadow: var(--frame-strong), var(--shadow-md);
  list-style: none;

  &__slot {
    --tone: var(--color-text-muted);

    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-2);
    transition: opacity var(--duration-slow) var(--easing-standard);

    &--red {
      --tone: var(--color-health);
    }
    &--yellow {
      --tone: var(--color-rarity-rare);
    }
    &--grey {
      --tone: var(--color-text-muted);
    }
    &--blue {
      --tone: var(--color-mana);
    }
    &--monster {
      --tone: var(--color-arcane);
    }
  }

  &__badge {
    position: relative;
    display: grid;
    place-items: center;
    inline-size: 1.75rem;
    block-size: 1.75rem;
    margin: var(--pixel);
    background: color-mix(in srgb, var(--tone) 22%, var(--color-surface-sunken));
    box-shadow:
      0 calc(-1 * var(--pixel)) var(--tone),
      0 var(--pixel) var(--tone),
      calc(-1 * var(--pixel)) 0 var(--tone),
      var(--pixel) 0 var(--tone);
    color: var(--tone);
    font-family: var(--font-family-display);
    font-size: 1.125rem;
    line-height: 1;
  }

  // Two pixel horns over a monster's token.
  &__slot--monster &__badge::before,
  &__slot--monster &__badge::after {
    position: absolute;
    top: calc(-3 * var(--pixel));
    inline-size: var(--pixel);
    block-size: calc(2 * var(--pixel));
    background: var(--tone);
    content: "";
  }

  &__slot--monster &__badge::before {
    left: var(--pixel);
  }

  &__slot--monster &__badge::after {
    right: var(--pixel);
  }

  &__name {
    max-inline-size: 9rem;
    overflow: hidden;
    color: var(--color-text-primary);
    font-family: var(--font-family-display);
    font-size: 1.25rem;
    line-height: 1;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  // The one who acts: a plate lit in its colour, ahead of the queue.
  &__slot--active {
    padding: var(--space-1) var(--space-3) var(--space-1) var(--space-1);
    margin-inline-end: var(--space-1);
    background: color-mix(in srgb, var(--tone) 18%, var(--color-surface-raised));
    box-shadow:
      0 calc(-1 * var(--pixel)) var(--tone),
      0 var(--pixel) var(--tone),
      calc(-1 * var(--pixel)) 0 var(--tone),
      var(--pixel) 0 var(--tone);

    .turn-order__badge {
      background: var(--tone);
      color: var(--color-text-inverse);
    }
  }

  &__slot--next {
    opacity: 0.45;
  }

  &__divider {
    flex: none;
    padding-inline: var(--space-1);
    border-inline-start: var(--pixel) solid var(--color-border-subtle);
    color: var(--color-text-muted);
    font-size: 0.6875rem;
    font-weight: var(--font-weight-bold);
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
}
</style>

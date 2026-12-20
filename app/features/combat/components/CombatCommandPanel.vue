<script setup lang="ts">
/**
 * The parchment at the bottom of the fight, as in the art team's mock-up: the party's
 * gauges on the left, the commands on the right (Fight, Object, Run), and the battle log.
 * Presentational: every choice is an event for the composable.
 */
import type { CommandStep, Gauges } from "../combatRules";
import {
  canAfford,
  describeItem,
  hpTone,
  itemBlockReason,
  partyTone,
} from "../combatRules";
import type { Ability, Combatant, CombatItem, FightResponse } from "../types";
import HeroXpBar from "~/features/player/components/HeroXpBar.vue";
import type { HeroProgress } from "~/features/player/types";
import CombatEffects from "./CombatEffects.vue";

const props = defineProps<{
  fight: FightResponse;
  gauges: Record<string, Gauges>;
  /** XP by Player hero id (`externalId`); a hero without any has no bar. */
  progress?: Record<string, HeroProgress>;
  /** The hero who must act; undefined while the monsters play or the fight is over. */
  hero: Combatant | undefined;
  shownTurnId: string | null;
  step: CommandStep;
  busy: boolean;
  log: string[];
  /** Seconds left to the hero's turn (server deadline); null when there is none. */
  secondsLeft?: number | null;
}>();

defineEmits<{
  fight: [];
  items: [];
  back: [];
  attack: [];
  ability: [ability: Ability];
  item: [item: CombatItem];
  defend: [];
  pass: [];
}>();

const lastLine = computed(() => props.log.at(-1) ?? "");

const prompt = computed(() => {
  if (props.fight.status !== "Active") return "";
  if (!props.hero) {
    if (props.busy) return "…";
    const teammate = props.fight.heroes.find(
      (member) => member.combatantId === props.fight.activeCombatantId,
    );
    return teammate ? `Waiting for ${teammate.name}…` : "The monsters are playing…";
  }
  if (props.step.kind === "target") {
    return props.step.action.type === "Attack" ||
      (props.step.action.type === "Ability" &&
        props.step.action.ability.target === "SingleEnemy")
      ? "Choose a monster."
      : "Choose a hero.";
  }
  return `${props.hero.name}'s turn.`;
});

const gauge = (hero: Combatant) =>
  props.gauges[hero.combatantId] ?? { hp: hero.hp, mana: hero.mana };
const percent = (value: number, max: number) =>
  max > 0 ? `${(value / max) * 100}%` : "0%";

/** Every item of the hero, with the reason why it cannot be used now, if any. */
const bag = computed(() => {
  const { hero } = props;
  if (!hero) return [];
  return hero.items.map((item) => ({
    item,
    blocked: itemBlockReason(item, hero, gauge(hero)),
  }));
});
</script>

<template>
  <section class="combat-panel" aria-label="Fight commands">
    <ul class="combat-panel__party">
      <li
        v-for="(member, index) in fight.heroes"
        :key="member.combatantId"
        class="combat-panel__member"
        :class="[
          'combat-panel__member--' + partyTone(index),
          { 'combat-panel__member--turn': shownTurnId === member.combatantId },
        ]"
      >
        <span class="combat-panel__name"
          >{{ member.name
          }}<span class="visually-hidden">{{ ` level ${member.level}` }}</span></span
        >
        <span class="combat-panel__bars">
          <!-- Not <meter>: browsers paint their own green bar and ignore its content. -->
          <span
            class="combat-panel__bar"
            :class="'combat-panel__bar--' + hpTone(gauge(member).hp, member.maxHp)"
            role="meter"
            :aria-label="`${member.name} health`"
            :aria-valuenow="gauge(member).hp"
            aria-valuemin="0"
            :aria-valuemax="member.maxHp"
          >
            <span :style="{ inlineSize: percent(gauge(member).hp, member.maxHp) }" />
          </span>
          <span
            v-if="member.maxMana > 0"
            class="combat-panel__bar combat-panel__bar--mana"
            role="meter"
            :aria-label="`${member.name} mana`"
            :aria-valuenow="gauge(member).mana"
            aria-valuemin="0"
            :aria-valuemax="member.maxMana"
          >
            <span
              :style="{ inlineSize: percent(gauge(member).mana, member.maxMana) }"
            />
          </span>
        </span>
        <span class="combat-panel__numbers">
          <span>{{ gauge(member).hp }}/{{ member.maxHp }}</span>
          <span
            v-if="member.maxMana > 0"
            :aria-label="`Mana ${gauge(member).mana} / ${member.maxMana}`"
          >
            {{ gauge(member).mana }}/{{ member.maxMana }}
          </span>
        </span>
        <HeroXpBar
          v-if="progress?.[member.externalId]"
          class="combat-panel__xp"
          :progress="progress[member.externalId]!"
          compact
        />
        <CombatEffects
          v-if="member.effects.length > 0"
          class="combat-panel__effects"
          :effects="member.effects"
          :owner="member.name"
        />
      </li>
    </ul>

    <div class="combat-panel__commands">
      <p class="combat-panel__prompt">
        {{ prompt }}
        <span
          v-if="hero && secondsLeft !== null && secondsLeft !== undefined"
          class="combat-panel__timer"
          :class="{ 'combat-panel__timer--urgent': secondsLeft <= 5 }"
          role="timer"
          :aria-label="`${secondsLeft} seconds left to act`"
          >{{ secondsLeft }} s</span
        >
      </p>

      <div v-if="step.kind === 'root'" class="combat-panel__buttons">
        <button
          type="button"
          class="combat-panel__button"
          :disabled="!hero"
          @click="$emit('fight')"
        >
          Fight
        </button>
        <button
          v-if="bag.length > 0"
          type="button"
          class="combat-panel__button"
          :disabled="!hero"
          @click="$emit('items')"
        >
          Object
        </button>
      </div>

      <div v-else-if="step.kind === 'fight' && hero" class="combat-panel__buttons">
        <button type="button" class="combat-panel__button" @click="$emit('attack')">
          Attack
        </button>
        <button
          v-for="ability in hero.abilities"
          :key="ability.abilityId"
          type="button"
          class="combat-panel__button"
          :disabled="!canAfford(hero, ability)"
          @click="$emit('ability', ability)"
        >
          {{ ability.name }} <small>{{ ability.manaCost }} MP</small>
        </button>
        <button type="button" class="combat-panel__button" @click="$emit('defend')">
          Defend
        </button>
        <button type="button" class="combat-panel__button" @click="$emit('pass')">
          Pass
        </button>
        <button
          type="button"
          class="combat-panel__button combat-panel__button--back"
          @click="$emit('back')"
        >
          Back
        </button>
      </div>

      <div v-else-if="step.kind === 'items' && hero" class="combat-panel__buttons">
        <button
          v-for="{ item, blocked } in bag"
          :key="item.itemId"
          type="button"
          class="combat-panel__button"
          :aria-disabled="blocked !== null"
          @click="blocked === null && $emit('item', item)"
        >
          <span class="combat-panel__item">
            {{ item.name }}
            <small>x{{ item.quantity }} {{ describeItem(item, hero) }}</small>
          </span>
          <span v-if="blocked" class="combat-panel__blocked">{{ blocked }}</span>
        </button>
        <button
          type="button"
          class="combat-panel__button combat-panel__button--back"
          @click="$emit('back')"
        >
          Back
        </button>
      </div>

      <div v-else-if="step.kind === 'target'" class="combat-panel__buttons">
        <button
          type="button"
          class="combat-panel__button combat-panel__button--back"
          @click="$emit('back')"
        >
          Back
        </button>
      </div>
    </div>

    <p class="combat-panel__log">{{ lastLine }}</p>
  </section>
</template>

<style scoped lang="scss">
.combat-panel__timer {
  margin-inline-start: var(--space-2);
  font-variant-numeric: tabular-nums;
  color: var(--color-text-muted);

  &--urgent {
    color: var(--color-danger);
    font-weight: 700;
  }
}

// The parchment of the mock-up, drawn with the design tokens' parchment palette.
.combat-panel {
  position: relative;
  display: grid;
  grid-template-columns: minmax(12rem, 1fr) minmax(14rem, 1.3fr);
  grid-template-areas:
    "party commands"
    "log log";
  gap: var(--space-2) var(--space-5);
  padding: var(--space-4) var(--space-6) var(--space-3);
  color: var(--palette-charcoal-700);
  background:
    radial-gradient(ellipse at 20% 30%, rgb(255 255 255 / 35%), transparent 60%),
    radial-gradient(ellipse at 80% 80%, rgb(117 101 80 / 25%), transparent 55%),
    var(--palette-parchment-300);
  border: 3px solid var(--palette-parchment-700);
  border-radius: 14px 30px 12px 26px / 26px 12px 30px 14px;
  box-shadow:
    inset 0 0 22px rgb(117 101 80 / 55%),
    0 8px 24px rgb(0 0 0 / 55%);
  font-family: var(--font-family-display);

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
    grid-template-areas: "party" "commands" "log";
    padding: var(--space-3) var(--space-4);
  }

  &__party {
    grid-area: party;
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__member {
    display: grid;
    grid-template-columns: 5rem 1fr auto;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    padding: 2px var(--space-2);
    border-radius: var(--radius-sm, 4px);

    &--turn {
      background: rgb(169 127 36 / 25%);
      outline: 1px solid var(--palette-gold-600);
    }

    &--red .combat-panel__name {
      color: var(--palette-blood-600);
    }
    &--yellow .combat-panel__name {
      color: var(--palette-gold-600);
    }
    &--grey .combat-panel__name {
      color: var(--palette-obsidian-500);
    }
    &--blue .combat-panel__name {
      color: #2f5f9e;
    }
  }

  &__name {
    font-variant: small-caps;
    font-weight: 700;
    text-align: right;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__bars {
    display: grid;
    gap: 2px;
  }

  &__bar {
    display: block;
    block-size: 0.7rem;
    overflow: hidden;
    border: 1px solid var(--palette-charcoal-600);
    border-radius: var(--radius-pill);
    background: #fff;

    > span {
      display: block;
      block-size: 100%;
      transition: inline-size 350ms ease-out;
    }

    &--high > span {
      background: var(--color-success);
    }

    &--medium > span {
      background: var(--color-accent);
    }

    &--low > span {
      background: var(--color-danger);
    }

    &--mana {
      block-size: 0.35rem;
      > span {
        background: var(--color-arcane);
      }
    }
  }

  &__numbers {
    display: grid;
    line-height: 1;
    min-inline-size: 4.5rem;
    font-family: var(--font-family-mono);
    font-size: var(--font-size-xs);
    text-align: right;
  }

  // Under the gauges, aligned with them.
  &__xp,
  &__effects {
    grid-column: 2 / -1;
  }

  &__commands {
    grid-area: commands;
    display: grid;
    align-content: start;
    gap: var(--space-2);
  }

  &__prompt {
    margin: 0;
    font-size: var(--font-size-sm);
    font-style: italic;
  }

  &__buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  &__button {
    min-inline-size: 7rem;
    padding: var(--space-1) var(--space-4);
    border: 2px solid var(--palette-charcoal-700);
    border-radius: 10px;
    background: #fff;
    color: var(--palette-charcoal-700);
    font-family: inherit;
    font-size: var(--font-size-sm);
    font-variant: small-caps;
    font-weight: 700;
    cursor: pointer;

    small {
      font-variant: normal;
      font-weight: 400;
      opacity: 0.7;
    }

    &:hover:not(:disabled, [aria-disabled="true"]) {
      background: var(--palette-gold-400);
    }

    &:focus-visible {
      outline: 3px solid var(--color-focus-ring);
      outline-offset: 2px;
    }

    &:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    // An item that cannot be used: greyed out beside a red cross. Only the item fades, never
    // the reason. Not `disabled`: the keyboard must still reach that reason.
    &[aria-disabled="true"] {
      --cross: var(--color-danger-strong) 44% 56%;

      padding-inline-start: calc(var(--space-5) + var(--space-4));
      border-style: dashed;
      background:
        linear-gradient(45deg, transparent 44%, var(--cross), transparent 56%),
        linear-gradient(-45deg, transparent 44%, var(--cross), transparent 56%);
      background-position: var(--space-2) center;
      background-repeat: no-repeat;
      background-size: var(--space-5) var(--space-5);
      cursor: not-allowed;

      .combat-panel__item {
        opacity: 0.75;
      }

      small {
        opacity: 1;
      }
    }

    &--back {
      min-inline-size: auto;
      background: transparent;
    }
  }

  &__blocked {
    display: block;
    font-size: var(--font-size-xs);
    font-variant: normal;
  }

  &__log {
    grid-area: log;
    min-block-size: 1.3em;
    margin: 0;
    font-size: var(--font-size-sm);
    text-align: center;
  }
}
</style>

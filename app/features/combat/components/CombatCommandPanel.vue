<script setup lang="ts">
/**
 * The panel at the bottom of the fight, in the look of the menus: the party's gauges on the
 * left, the commands on the right (Fight, Object, Run), and the battle log.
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
import UiPixelIcon from "~/shared/ui/UiPixelIcon.vue";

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
          <!-- Browsers paint their own <meter>: it is only read out, the bar is drawn beside it. -->
          <meter
            class="visually-hidden"
            :aria-label="`${member.name} health`"
            min="0"
            :max="member.maxHp"
            :value="gauge(member).hp"
          />
          <span
            class="combat-panel__bar"
            :class="'combat-panel__bar--' + hpTone(gauge(member).hp, member.maxHp)"
            aria-hidden="true"
          >
            <span :style="{ inlineSize: percent(gauge(member).hp, member.maxHp) }" />
          </span>
          <meter
            v-if="member.maxMana > 0"
            class="visually-hidden"
            :aria-label="`${member.name} mana`"
            min="0"
            :max="member.maxMana"
            :value="gauge(member).mana"
          />
          <span
            v-if="member.maxMana > 0"
            class="combat-panel__bar combat-panel__bar--mana"
            aria-hidden="true"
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
        <div v-if="member.traits?.gear" class="combat-panel__powers">
          <strong v-if="member.traits.gear.barrier"
            >Barrier +{{ member.traits.gear.barrier }}</strong
          >
          <span
            v-for="power in member.traits.gear.powers"
            :key="power.code"
            :title="power.description"
            :class="{ 'is-spent': power.spent }"
          >
            <span v-if="power.code.startsWith('set-')">Set</span> {{ power.name }}
            <span v-if="power.spent">Spent</span>
            <span v-else-if="power.threshold > 1"
              >{{ power.charges }}/{{ power.threshold }}</span
            >
            <span v-if="power.stacks">×{{ power.stacks }}</span>
            <span v-if="power.remainingTurns > 0">
              {{ power.remainingTurns }}
              {{ power.remainingTurns === 1 ? "turn" : "turns" }}
            </span>
            <span v-if="power.readyRound > fight.round"
              >Ready R{{ power.readyRound }}</span
            >
          </span>
        </div>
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
          ><UiPixelIcon name="hourglass" />{{ secondsLeft }} s</span
        >
      </p>

      <div v-if="step.kind === 'root'" class="combat-panel__buttons">
        <button
          type="button"
          class="combat-panel__button"
          :disabled="!hero"
          @click="$emit('fight')"
        >
          <UiPixelIcon name="sword" />Fight
        </button>
        <button
          v-if="bag.length > 0"
          type="button"
          class="combat-panel__button"
          :disabled="!hero"
          @click="$emit('items')"
        >
          <UiPixelIcon name="potion" />Object
        </button>
      </div>

      <div v-else-if="step.kind === 'fight' && hero" class="combat-panel__buttons">
        <button type="button" class="combat-panel__button" @click="$emit('attack')">
          <UiPixelIcon name="sword" />Attack
        </button>
        <button
          v-for="ability in hero.abilities"
          :key="ability.abilityId"
          type="button"
          class="combat-panel__button"
          :disabled="!canAfford(hero, ability)"
          @click="$emit('ability', ability)"
        >
          <UiPixelIcon name="sparkle" />{{ ability.name }}
          <small>{{ ability.manaCost }} MP</small>
        </button>
        <button type="button" class="combat-panel__button" @click="$emit('defend')">
          <UiPixelIcon name="shield" />Defend
        </button>
        <button type="button" class="combat-panel__button" @click="$emit('pass')">
          <UiPixelIcon name="hourglass" />Pass
        </button>
        <button
          type="button"
          class="combat-panel__button combat-panel__button--back"
          @click="$emit('back')"
        >
          <UiPixelIcon name="back" />Back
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
          <UiPixelIcon name="back" />Back
        </button>
      </div>

      <div v-else-if="step.kind === 'target'" class="combat-panel__buttons">
        <button
          type="button"
          class="combat-panel__button combat-panel__button--back"
          @click="$emit('back')"
        >
          <UiPixelIcon name="back" />Back
        </button>
      </div>
    </div>

    <p class="combat-panel__log">{{ lastLine }}</p>
  </section>
</template>

<style scoped lang="scss">
// A night panel in a notched pixel frame, like every panel of the game: the party on the
// left, the commands on the right, the last line of the log underneath. On a phone: the
// party in a tight list, then two columns of big keys for the thumbs.
.combat-panel {
  position: relative;
  display: grid;
  grid-template-areas: "party" "commands" "log";
  gap: var(--space-2);
  margin: var(--pixel);
  padding: var(--space-3);
  background-color: color-mix(in srgb, var(--color-surface-base) 94%, transparent);
  box-shadow: var(--frame-strong), var(--shadow-lg);
  color: var(--color-text-primary);

  @include bp.from("md") {
    grid-template-columns: minmax(13rem, 1fr) minmax(16rem, 1.3fr);
    grid-template-areas:
      "party commands"
      "log log";
    gap: var(--space-3) var(--space-5);
    padding: var(--space-4) var(--space-5) var(--space-3);
  }

  &__party {
    grid-area: party;
    display: grid;
    align-content: start;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;

    @include bp.from("md") {
      gap: var(--space-2);
    }
  }

  &__member {
    display: grid;
    grid-template-columns: 4.5rem 1fr auto;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    margin: var(--pixel);
    padding: var(--space-1) var(--space-2);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-subtle);

    @include bp.from("md") {
      grid-template-columns: 5.5rem 1fr auto;
    }

    // Whose turn it is: the accent frame, never the colour alone (the prompt says it).
    &--turn {
      background: color-mix(
        in srgb,
        var(--color-accent) 12%,
        var(--color-surface-raised)
      );
      box-shadow: var(--frame-accent);
    }

    &--red .combat-panel__name {
      color: var(--color-health);
    }
    &--yellow .combat-panel__name {
      color: var(--color-rarity-rare);
    }
    &--grey .combat-panel__name {
      color: var(--color-text-muted);
    }
    &--blue .combat-panel__name {
      color: var(--color-mana);
    }
  }

  &__name {
    overflow: hidden;
    font-family: var(--font-family-display);
    font-size: 1.25rem;
    line-height: 1;
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__bars {
    position: relative;
    display: grid;
    gap: var(--pixel);
  }

  // A sunken groove in a notched frame, as in the dungeon's gauges.
  &__bar {
    display: block;
    block-size: calc(3 * var(--pixel));
    margin: var(--pixel);
    overflow: hidden;
    background: var(--color-surface-sunken);
    box-shadow: var(--frame-subtle);

    > span {
      display: block;
      block-size: 100%;
      box-shadow: inset 0 var(--pixel) rgb(255 255 255 / 25%);
      transition: inline-size 350ms var(--easing-standard);
    }

    &--high > span {
      background: var(--color-success);
    }

    &--medium > span {
      background: var(--color-accent);
    }

    &--low > span {
      background: var(--color-health);
    }

    &--mana {
      block-size: calc(2 * var(--pixel));

      > span {
        background: var(--color-arcane);
        box-shadow: none;
      }
    }
  }

  &__numbers {
    display: grid;
    min-inline-size: 3.75rem;
    color: var(--color-text-muted);
    font-size: var(--font-size-xs);
    font-variant-numeric: tabular-nums;
    line-height: 1.15;
    text-align: right;
  }

  // Under the gauges, aligned with them.
  &__powers {
    grid-column: 2 / -1;
    display: flex;
    flex-wrap: wrap;
    gap: 0.15rem 0.5rem;
    color: var(--color-arcane);
    font-size: var(--font-size-xs);
    > span {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: var(--space-1);
    }
    > span > span {
      padding-inline: var(--space-1);
      background: var(--color-surface-sunken);
      color: var(--color-text-muted);
      white-space: nowrap;
    }
    .is-spent {
      color: var(--color-text-muted);
    }
  }
  &__xp,
  &__effects {
    grid-column: 2 / -1;
  }

  &__xp :deep(progress) {
    height: calc(2 * var(--pixel));
    margin: var(--pixel);
    background-color: var(--color-surface-sunken);
    box-shadow: var(--frame-subtle);
  }

  &__commands {
    grid-area: commands;
    display: grid;
    align-content: start;
    gap: var(--space-2);
  }

  &__prompt {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin: 0;
    color: var(--color-text-highlight);
    font-family: var(--font-family-display);
    font-size: 1.375rem;
    line-height: 1.1;
  }

  &__timer {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    margin: var(--pixel);
    padding: 0 var(--space-2);
    background: var(--color-surface-sunken);
    box-shadow: var(--frame-subtle);
    color: var(--color-text-primary);
    font-size: 1.125rem;
    font-variant-numeric: tabular-nums;

    &--urgent {
      background: var(--color-danger-strong);
      box-shadow: var(--frame-danger);

      @include bp.motion-safe {
        animation: combat-timer-urgent 1s steps(2) infinite;
      }
    }
  }

  &__buttons {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
    padding: var(--pixel);

    @include bp.from("md") {
      display: flex;
      flex-wrap: wrap;
    }
  }

  // The pixel key of the menus (UiButton): a lit top edge, a dark lower one it sinks into.
  &__button {
    --face: var(--color-surface-overlay);
    --edge: var(--color-border-strong);

    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-block-size: 3rem;
    min-inline-size: 0;
    margin: var(--pixel);
    padding: var(--space-1) var(--space-4);
    border: 0;
    background: var(--face);
    box-shadow:
      inset 0 var(--pixel) rgb(255 255 255 / 22%),
      inset 0 calc(-1 * var(--pixel)) rgb(0 0 0 / 28%),
      0 calc(-1 * var(--pixel)) var(--edge),
      0 var(--pixel) var(--edge),
      calc(-1 * var(--pixel)) 0 var(--edge),
      var(--pixel) 0 var(--edge);
    color: var(--color-text-primary);
    font-family: var(--font-family-display);
    font-size: 1.25rem;
    line-height: 1;
    cursor: pointer;
    touch-action: manipulation;
    transition: filter var(--duration-fast) var(--easing-standard);

    @include bp.from("md") {
      min-block-size: 2.75rem;
      min-inline-size: 7.5rem;
    }

    small {
      color: var(--color-arcane);
      font-family: var(--font-family-body);
      font-size: var(--font-size-xs);
      font-weight: var(--font-weight-bold);
    }

    :deep(.ui-pixel-icon) {
      flex: none;
    }

    &:hover:not(:disabled, [aria-disabled="true"]) {
      filter: brightness(1.15);
    }

    &:active:not(:disabled, [aria-disabled="true"]) {
      translate: 0 2px;
      filter: brightness(0.94);
    }

    &:focus-visible {
      outline-offset: 6px;
    }

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    // An item that cannot be used: greyed out beside a red cross. Only the item fades, never
    // the reason. Not `disabled`: the keyboard must still reach that reason.
    &[aria-disabled="true"] {
      --cross: var(--color-danger) 44% 56%;
      --face: var(--color-surface-raised);
      --edge: var(--color-border-subtle);

      flex-direction: column;
      align-items: start;
      padding-inline-start: calc(var(--space-5) + var(--space-4));
      background:
        linear-gradient(45deg, transparent 44%, var(--cross), transparent 56%),
        linear-gradient(-45deg, transparent 44%, var(--cross), transparent 56%),
        var(--face);
      background-position: var(--space-2) center;
      background-repeat: no-repeat;
      background-size:
        var(--space-5) var(--space-5),
        var(--space-5) var(--space-5),
        auto;
      cursor: not-allowed;

      .combat-panel__item {
        opacity: 0.6;
      }
    }

    // Back is a ghost key: a frame, no face.
    &--back {
      --face: transparent;

      box-shadow: var(--frame-subtle);
      color: var(--color-text-muted);
    }
  }

  &__item {
    display: grid;
    gap: 2px;
    text-align: start;
  }

  &__blocked {
    display: block;
    color: var(--color-danger);
    font-family: var(--font-family-body);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-bold);
  }

  &__log {
    grid-area: log;
    min-block-size: 1.3em;
    margin: 0;
    padding-block-start: var(--space-2);
    border-block-start: var(--pixel) solid var(--color-border-subtle);
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
    text-align: center;
  }
}

@keyframes combat-timer-urgent {
  50% {
    filter: brightness(1.3);
  }
}
</style>

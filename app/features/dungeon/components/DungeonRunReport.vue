<script setup lang="ts">
import { computed } from "vue";
import HeroPortraitPlaceholder from "~/features/player/components/HeroPortraitPlaceholder.vue";
import HeroXpBar from "~/features/player/components/HeroXpBar.vue";
import type { HeroClassCode, SessionHero } from "~/features/player/types";
import ItemIcon from "~/features/reward/components/ItemIcon.vue";
import { lootIcon } from "~/features/reward/chestReveal";
import UiPixelIcon from "~/shared/ui/UiPixelIcon.vue";
import type { RunRecapDetails } from "../composables/useRunRecap";
import { runDuration, summarizeRunLoot } from "../runRecap";
import type { DungeonRunResponse } from "../types";

const props = defineProps<{
  run: DungeonRunResponse;
  details?: RunRecapDetails;
  loading?: boolean;
  xpPending?: boolean;
}>();
const number = (n: number) => n.toLocaleString("en-US");
const totals = computed(() => props.details?.combat?.totals);
const heroIds = computed(() =>
  props.run.heroIds?.length
    ? props.run.heroIds
    : (props.run.heroes?.map((h) => h.heroId) ?? []),
);
const members = computed(() =>
  heroIds.value.map((id, index) => {
    const member = props.details?.session?.members.find((m) => m.id === id);
    const combat = props.details?.combat?.heroes.find((h) => h.heroId === id);
    const hero = props.run.heroes?.find((h) => h.heroId === id);
    const progress = props.details?.progress[id];
    const classCode = member?.classCode ?? combat?.classCode;
    return {
      id,
      name: member?.name ?? combat?.name ?? `Hero ${index + 1}`,
      classCode: ["warrior", "mage", "shaman"].includes(classCode ?? "")
        ? (classCode as HeroClassCode)
        : null,
      appearance: member?.appearance,
      equipment: member?.equipment,
      level: progress?.level ?? member?.level ?? combat?.level,
      progress,
      combat,
      isYou: Boolean(
        member?.playerId && props.details?.rewards?.viewerPlayerId === member.playerId,
      ),
      status: !hero
        ? "Left"
        : hero.ghost || hero.currentHp === 0
          ? "Knocked out"
          : "Standing",
    };
  }),
);
const loot = computed(() => summarizeRunLoot(props.details?.rewards ?? null));
const itemCount = computed(() =>
  loot.value.reduce((sum, item) => sum + item.quantity, 0),
);
const duration = computed(() =>
  runDuration(
    props.run.startedAt,
    props.details?.session?.endedAt ??
      (props.run.status === "abandoned"
        ? null
        : props.details?.combat?.lastCombatEndedAt),
  ),
);
const xpCredited = computed(() =>
  members.value.length && members.value.every((m) => m.progress?.runXp !== undefined)
    ? members.value.reduce((sum, m) => sum + m.progress!.runXp!, 0)
    : null,
);
const exploration = computed(() => [
  {
    label: "Floor reached",
    value: `${props.run.currentFloor + 1} / ${props.run.floorCount}`,
  },
  {
    label: "Bosses cleared",
    value: `${Math.min(props.run.floorCount, props.run.currentFloor + Number(props.run.floorBossDefeated))} / ${props.run.floorCount}`,
  },
  { label: "Exploration turns", value: number(props.run.turn) },
  ...(duration.value ? [{ label: "Duration", value: duration.value }] : []),
]);
const highlights = computed(() =>
  totals.value
    ? [
        {
          label: "Damage dealt",
          value: totals.value.damageDealt,
          icon: "sword" as const,
          tone: "damage",
        },
        {
          label: "Healing done",
          value: totals.value.healingDone,
          icon: "potion" as const,
          tone: "healing",
        },
        {
          label: "Enemies defeated",
          value: totals.value.enemiesDefeated,
          icon: "trophy" as const,
          tone: "enemies",
        },
      ]
    : [],
);
const combatMetrics = computed(() =>
  totals.value
    ? [
        {
          label: "Combats won",
          value: `${totals.value.victories} / ${totals.value.combats}`,
        },
        { label: "Combat rounds", value: number(totals.value.rounds) },
        { label: "Damage taken", value: number(totals.value.damageTaken) },
        { label: "Critical hits", value: number(totals.value.criticalHits) },
        { label: "Attacks", value: number(totals.value.attacks) },
        { label: "Abilities used", value: number(totals.value.abilitiesUsed) },
        { label: "Items used in combat", value: number(totals.value.itemsUsed) },
        { label: "Mana restored in combat", value: number(totals.value.manaRestored) },
      ]
    : [],
);
const recipientNames = (ids: string[]) =>
  ids
    .map((id) => members.value.find((m) => m.id === id)?.name ?? "Unknown hero")
    .join(", ");
// Current APIs identify party members by their hero's name, not an account nickname.
const classLabel = (code: SessionHero["classCode"]) =>
  ({ warrior: "Warrior", mage: "Mage", shaman: "Shaman" })[code];
</script>

<template>
  <div class="run-report">
    <dl class="run-report__exploration">
      <div v-for="metric in exploration" :key="metric.label">
        <dt>{{ metric.label }}</dt>
        <dd>{{ metric.value }}</dd>
      </div>
    </dl>

    <div
      v-if="run.combatEnabled !== false && heroIds.length"
      class="run-report__columns"
    >
      <section class="run-report__section" aria-labelledby="run-combat-stats">
        <h3 id="run-combat-stats"><UiPixelIcon name="sword" /> Combat statistics</h3>
        <template v-if="totals">
          <p v-if="!details?.combat?.isComplete" class="run-report__note">
            Recorded so far — a combat is still in progress.
          </p>
          <dl class="run-report__highlights">
            <div
              v-for="stat in highlights"
              :key="stat.label"
              :class="`run-report__highlight--${stat.tone}`"
            >
              <UiPixelIcon :name="stat.icon" />
              <dt>{{ stat.label }}</dt>
              <dd>{{ number(stat.value) }}</dd>
            </div>
          </dl>
          <p class="run-report__enemy-breakdown">
            <span>{{ totals.bossesDefeated }} bosses</span>
            <span>{{ totals.subBossesDefeated }} sub-bosses</span>
            <span
              >{{
                totals.enemiesDefeated -
                totals.bossesDefeated -
                totals.subBossesDefeated
              }}
              ordinary enemies</span
            >
          </p>
          <dl class="run-report__combat-metrics">
            <div v-for="metric in combatMetrics" :key="metric.label">
              <dt>{{ metric.label }}</dt>
              <dd>{{ metric.value }}</dd>
            </div>
          </dl>
        </template>
        <p v-else class="run-report__note">
          {{
            loading
              ? "Loading combat statistics…"
              : "Combat statistics are unavailable."
          }}
        </p>
      </section>

      <section class="run-report__section" aria-labelledby="run-rewards-title">
        <h3 id="run-rewards-title"><UiPixelIcon name="bag" /> Expedition rewards</h3>
        <dl class="run-report__reward-totals">
          <div>
            <dt>Party XP credited</dt>
            <dd>
              {{ xpCredited === null ? "—" : `+${number(xpCredited)}` }} <span>XP</span>
            </dd>
          </div>
          <div>
            <dt>Items awarded</dt>
            <dd>{{ details?.rewards ? number(itemCount) : "—" }}</dd>
          </div>
        </dl>
        <p v-if="xpPending" class="run-report__note" role="status">
          XP is still being credited. Confirmed gains are shown below.
        </p>
        <ul
          v-if="loot.length"
          class="run-report__loot"
          role="list"
          aria-label="Awarded loot"
        >
          <li v-for="item in loot" :key="`${item.itemId}-${item.rarity}`">
            <ItemIcon :icon="lootIcon(item)" :scale="2" />
            <div>
              <strong :class="`run-report__rarity--${item.rarity}`">{{
                item.name
              }}</strong><small>{{ recipientNames(item.recipients) }}</small>
            </div>
            <span>×{{ item.quantity }}</span>
          </li>
        </ul>
        <p v-else class="run-report__note">
          {{
            loading
              ? "Loading awarded loot…"
              : details?.rewards
                ? "No loot was awarded."
                : "Awarded loot is unavailable."
          }}
        </p>
      </section>
    </div>

    <section
      v-if="run.combatEnabled !== false && members.length"
      class="run-report__section"
      aria-labelledby="run-party-title"
    >
      <h3 id="run-party-title">
        <UiPixelIcon name="shield" /> The party
        <span
          >{{ members.filter((m) => m.status === "Standing").length }} /
          {{ members.length }} standing</span
        >
      </h3>
      <ul class="run-report__party" role="list">
        <li
          v-for="member in members"
          :key="member.id"
          class="run-report__hero"
          data-cy="recap-hero"
        >
          <div class="run-report__hero-heading">
            <HeroPortraitPlaceholder
              v-if="member.classCode"
              :class-code="member.classCode"
              :appearance="member.appearance"
              :equipment="member.equipment ?? undefined"
              label=""
            />
            <div>
              <h4>{{ member.name }} <small v-if="member.isYou">You</small></h4>
              <p>
                {{ member.classCode ? classLabel(member.classCode) : "Hero" }}
                <span>{{ member.status }}</span>
              </p>
            </div>
          </div>
          <HeroXpBar v-if="member.progress" :progress="member.progress" />
          <p v-else class="run-report__note">
            <strong v-if="member.level">Lv {{ member.level }}</strong>
            {{ loading ? "Loading XP…" : "XP unavailable" }}
          </p>
          <p v-if="member.progress?.runXp !== undefined" class="run-report__hero-gain">
            +{{ number(member.progress.runXp) }} XP <span>this expedition</span>
          </p>
          <p v-if="member.combat" class="run-report__contribution">
            <span
              ><UiPixelIcon name="sword" />
              {{ number(member.combat.damageDealt) }}</span
            ><span
              ><UiPixelIcon name="potion" />
              {{ number(member.combat.healingDone) }}</span
            ><span class="visually-hidden">Damage dealt, healing done</span>
          </p>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped lang="scss">
.run-report {
  display: grid;
  gap: var(--space-5);
  font-variant-numeric: tabular-nums;
  h3 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0 0 var(--space-4);
    font-size: var(--font-size-lg);
    span {
      margin-inline-start: auto;
      font-size: var(--font-size-sm);
      color: var(--color-text-muted);
      font-family: var(--font-family-body);
    }
  }
  dl {
    margin: 0;
  }
  dd {
    margin: 0;
  }
  dt {
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }
  &__exploration {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
    div {
      display: flex;
      flex-direction: column-reverse;
      gap: var(--space-1);
      padding: var(--space-3);
      background: var(--color-surface-sunken);
      border-inline-start: var(--pixel) solid var(--color-border-accent);
    }
    dd {
      font-family: var(--font-family-display);
      font-size: var(--font-size-xl);
    }
  }
  &__columns {
    display: grid;
    gap: var(--space-5);
    min-inline-size: 0;
  }
  &__section {
    min-inline-size: 0;
    padding-block-start: var(--space-4);
    border-block-start: var(--pixel) solid var(--color-border-subtle);
  }
  &__highlights {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-2);
    div {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
      padding: var(--space-3) var(--space-2);
      background: var(--color-surface-sunken);
    }
    dt {
      font-size: var(--font-size-xs);
    }
    dd {
      font-family: var(--font-family-display);
      font-size: var(--font-size-xl);
    }
  }
  &__highlight--damage {
    color: var(--color-danger);
  }
  &__highlight--healing {
    color: var(--color-success);
  }
  &__highlight--enemies {
    color: var(--color-text-highlight);
  }
  &__enemy-breakdown {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-4);
    margin: var(--space-3) 0;
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
  }
  &__combat-metrics {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3) var(--space-4);
    div {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--space-1);
    }
    dd {
      font-family: var(--font-family-display);
      font-size: 1.25rem;
    }
    dt {
      font-size: var(--font-size-xs);
    }
  }
  &__reward-totals {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
    div {
      padding: var(--space-3);
      background: var(--color-surface-sunken);
    }
    dd {
      color: var(--color-text-highlight);
      font-family: var(--font-family-display);
      font-size: var(--font-size-xl);
      span {
        font-size: var(--font-size-lg);
      }
    }
  }
  &__loot {
    display: grid;
    gap: var(--space-3);
    max-block-size: 17rem;
    margin: var(--space-4) 0 0;
    padding: var(--space-1);
    overflow: auto;
    list-style: none;
    li {
      display: flex;
      align-items: center;
      gap: var(--space-3);
    }
    li > div {
      flex: 1;
      min-inline-size: 0;
    }
    strong {
      display: block;
      font-size: var(--font-size-sm);
      overflow-wrap: anywhere;
    }
    small {
      display: block;
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
    }
  }
  &__party {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
    gap: var(--space-3);
    margin: 0;
    padding: var(--space-1);
    list-style: none;
  }
  &__hero {
    display: grid;
    align-content: start;
    gap: var(--space-3);
    min-inline-size: 0;
    padding: var(--space-4);
    background: var(--color-surface-sunken);
    box-shadow: var(--frame-subtle);
  }
  &__hero-heading {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-inline-size: 0;
    > div {
      min-inline-size: 0;
    }
    h4 {
      margin: 0;
      font-family: var(--font-family-display);
      font-size: var(--font-size-lg);
      overflow-wrap: anywhere;
    }
    h4 small {
      color: var(--color-text-highlight);
      font-family: var(--font-family-body);
      font-size: var(--font-size-xs);
    }
    p {
      margin: 0;
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
    }
    p span {
      display: inline-block;
      margin-inline-start: var(--space-2);
      padding-inline: var(--space-2);
      background: var(--color-surface-overlay);
      color: var(--color-text-primary);
    }
    .hero-portrait {
      flex: none;
    }
  }
  &__hero-gain {
    margin: 0;
    color: var(--color-success);
    font-family: var(--font-family-display);
    font-size: 1.25rem;
    span {
      color: var(--color-text-muted);
      font-family: var(--font-family-body);
      font-size: var(--font-size-xs);
    }
  }
  &__contribution {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
    margin: 0;
    padding-block-start: var(--space-2);
    border-block-start: var(--pixel) solid var(--color-border-subtle);
    color: var(--color-text-muted);
    font-size: var(--font-size-xs);
    span {
      display: flex;
      align-items: center;
      gap: var(--space-1);
    }
  }
  &__note strong {
    margin-inline-end: var(--space-2);
    color: var(--color-text-primary);
  }
  &__note {
    margin-block: var(--space-3);
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }
  @each $rarity in common, uncommon, rare, epic, legendary {
    &__rarity--#{$rarity} {
      color: var(--color-rarity-#{$rarity});
    }
  }
  @include bp.from("md") {
    &__exploration {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    &__columns {
      grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
      gap: var(--space-6);
    }
  }
}
</style>

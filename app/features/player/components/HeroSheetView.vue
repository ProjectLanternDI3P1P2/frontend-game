<script setup lang="ts">
import { watch } from "vue";
import { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";
import UiIconButton from "~/shared/ui/UiIconButton.vue";
import { NoticeTone } from "~/shared/ui/UiNotice.vue";
import UiPixelIcon from "~/shared/ui/UiPixelIcon.vue";
import { useToast } from "~/shared/composables/useToast";
import { GatewayError } from "~/shared/utils/gateway";
import { usePlayerApi } from "~/features/player/api/playerApi";
import HeroEquipmentPreview from "~/features/reward/components/HeroEquipmentPreview.vue";
import DungeonHall from "~/components/DungeonHall.vue";
import EquippedHero from "~/features/reward/components/EquippedHero.vue";
import ItemIcon from "~/features/reward/components/ItemIcon.vue";
import { equipmentStatBreakdown } from "~/features/reward/inventoryRules";
import { ATTRIBUTE_ICONS } from "~/features/reward/itemLooks";
import type { InventoryItem } from "~/features/reward/types";
import HeroDeletionModal from "~/features/player/components/HeroDeletionModal.vue";
import HeroPortraitHeading from "~/features/player/components/HeroPortraitHeading.vue";
import HeroRenameModal from "~/features/player/components/HeroRenameModal.vue";
import HeroStatValue from "~/features/player/components/HeroStatValue.vue";
import HeroXpBar from "~/features/player/components/HeroXpBar.vue";
import NewGamePlusBadge from "~/features/player/components/NewGamePlusBadge.vue";
import { useHeroDeletion } from "~/features/player/composables/useHeroDeletion";
import { useHeroProgress } from "~/features/player/composables/useHeroProgress";
import type {
  HeroAbility,
  HeroClassOption,
  HeroSheet,
  HeroSummary,
} from "~/features/player/types";

const props = defineProps<{ playerId: string; heroId: string }>();
const emit = defineEmits<{ deleted: []; renamed: [name: string] }>();
const playerId = computed(() => props.playerId);
const heroId = computed(() => props.heroId);
const hero = ref<HeroSheet | null>(null);
const heroSummary = ref<HeroSummary | null>(null);
const heroCount = ref(0);
const equipped = ref<InventoryItem[]>();
const weaponBaseDamage = ref<number>();
const heroClass = ref<HeroClassOption | null>(null);
const loading = ref(true);
const renameOpen = ref(false);
const renameButton = ref<InstanceType<typeof UiIconButton> | null>(null);
const error = ref("");
const { success } = useToast();
const { progress, refresh: refreshProgress } = useHeroProgress();
const heroProgress = computed(() => hero.value && progress.value[hero.value.id]);
const equippedStats = computed(() => {
  const items = equipped.value;
  if (!items || items.some((item) => item.stats == null)) return;
  const attack = hero.value?.attack;
  const speed = hero.value?.speed;
  const weapon = weaponBaseDamage.value;
  return {
    attack:
      attack === undefined || weapon === undefined
        ? undefined
        : equipmentStatBreakdown(attack, "ATTACK", items, weapon),
    defense: equipmentStatBreakdown(0, "DEFENSE", items),
    speed:
      speed === undefined ? undefined : equipmentStatBreakdown(speed, "SPEED", items),
  };
});
const combatStats = computed(() => {
  const stats = equippedStats.value;
  const rows = [
    {
      label: stats?.attack ? "Attack" : "Base attack",
      stat: stats?.attack,
      fallback: hero.value?.attack,
    },
    { label: "Defense", stat: stats?.defense, fallback: "Unavailable" },
    {
      label: stats?.speed ? "Speed" : "Base speed",
      stat: stats?.speed,
      fallback: hero.value?.speed,
    },
  ];
  return rows.flatMap((row) =>
    row.fallback === undefined ? [] : [{ ...row, fallback: row.fallback }],
  );
});
const combatBreakdown = computed(() =>
  combatStats.value.filter(
    ({ stat }) => stat && (stat.flat.length || stat.percent.length),
  ),
);

function onEquipmentRead(
  items: InventoryItem[] | undefined,
  damage: number | undefined,
) {
  equipped.value = items;
  weaponBaseDamage.value = damage;
}

const activeSession = computed(() => heroSummary.value?.activeSession ?? null);
watch(
  renameOpen,
  (open) => {
    if (!open) renameButton.value?.$el.focus();
  },
  { flush: "post" },
);
const heroClassLabel = computed(
  () =>
    heroClass.value?.label ??
    (hero.value
      ? hero.value.classCode.charAt(0).toUpperCase() + hero.value.classCode.slice(1)
      : ""),
);
/** "SingleEnemy" reads "single enemy". */
const targetLabel = (ability: HeroAbility) =>
  ability.targetingType.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
const ATTRIBUTES = ["strength", "endurance", "agility", "intelligence"] as const;
const formattedCreatedAt = computed(() => {
  if (!hero.value) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(hero.value.createdAt));
});
async function refreshHero() {
  const [loadedHero, heroes, heroClasses] = await Promise.all([
    usePlayerApi().getHeroSheet(playerId.value, heroId.value),
    usePlayerApi().listHeroes(playerId.value),
    usePlayerApi().listHeroClasses(),
  ]);
  hero.value = loadedHero;
  heroSummary.value = heroes.find((item) => item.id === loadedHero.id) ?? null;
  heroCount.value = heroes.length;
  heroClass.value =
    heroClasses.find((item) => item.code === loadedHero.classCode) ?? null;
}

async function load() {
  loading.value = true;
  error.value = "";
  void refreshProgress([heroId.value]);
  try {
    await refreshHero();
  } catch (cause) {
    error.value =
      cause instanceof GatewayError ? cause.message : "Unable to load this hero.";
  } finally {
    loading.value = false;
  }
}

async function onRenamed(name: string) {
  error.value = "";
  if (hero.value) hero.value.name = name;
  emit("renamed", name);
  success("Your hero is now called " + name + ".", { title: "Hero renamed" });
  try {
    await refreshHero();
  } catch (cause) {
    error.value =
      cause instanceof GatewayError ? cause.message : "Unable to load this hero.";
  }
}

/** US-PLAYER-10: a running dungeon blocks deletion; a lobby is closed first. */
const deletion = useHeroDeletion(playerId, hero, activeSession, {
  deleteHero: (player, id) => usePlayerApi().deleteHero(player, id),
  refresh: refreshHero,
  navigate: (path) => {
    if (path === `/players/${encodeURIComponent(playerId.value)}/heroes`) {
      emit("deleted");
      return;
    }
    return navigateTo(path);
  },
  notifySuccess: (message, title) => success(message, { title }),
});
const {
  open: deletionOpen,
  step: deletionStep,
  deleting,
  error: deletionError,
  closesLobby,
  sessionId: activeSessionId,
} = deletion;

onMounted(load);
</script>

<template>
  <div class="hero-detail" :inert="renameOpen">
    <HeroRenameModal
      v-if="hero"
      v-model="renameOpen"
      :player-id="playerId"
      :hero-id="hero.id"
      :hero-name="hero.name"
      @renamed="onRenamed"
    />

    <UiNotice
      v-if="error"
      class="hero-detail__notice scroll-pane"
      :tone="NoticeTone.DANGER"
    >
      {{ error }}
      <UiButton :size="ButtonSize.SM" :variant="ButtonVariant.GHOST" @click="load"
        >Retry</UiButton
      >
    </UiNotice>
    <UiNotice v-else-if="loading" class="hero-detail__notice" :tone="NoticeTone.INFO">
      Loading hero…
    </UiNotice>

    <template v-else-if="hero">
      <div class="hero-detail__grid">
        <aside class="hero-detail__identity">
          <DungeonHall class="hero-detail__portrait" torches>
            <HeroPortraitHeading :name="hero.name">
              <UiIconButton
                ref="renameButton"
                label="Rename the hero"
                @click="renameOpen = true"
              >
                <UiPixelIcon name="pencil" />
              </UiIconButton>
            </HeroPortraitHeading>
            <EquippedHero
              fit
              :class-code="hero.classCode"
              :appearance="hero.appearance"
              :equipped="equipped"
              :label="hero.name + ' portrait'"
            />
          </DungeonHall>
          <HeroXpBar
            class="hero-detail__progress"
            :progress="heroProgress ?? undefined"
          >
            <template #level>
              <span>Level {{ hero.level }}</span>
              <NewGamePlusBadge :dungeon-level="hero.dungeonLevel" />
            </template>
          </HeroXpBar>
          <dl class="hero-detail__stats">
            <div>
              <dt>Health</dt>
              <dd>{{ hero.maximumHealth }} HP</dd>
            </div>
            <div v-if="hero.maximumMana !== undefined">
              <dt>Mana</dt>
              <dd>{{ hero.maximumMana }} MP</dd>
            </div>
            <div v-for="row in combatStats" :key="row.label">
              <dt>{{ row.label }}</dt>
              <dd><HeroStatValue :stat="row.stat" :fallback="row.fallback" /></dd>
            </div>
          </dl>
        </aside>

        <div
          class="hero-detail__panels scroll-pane"
          role="region"
          aria-label="Hero details"
          tabindex="0"
        >
          <section class="hero-detail__panel hero-detail__panel--class">
            <h2>{{ heroClassLabel }}</h2>
            <p>
              {{ heroClass?.description ?? "Class details are currently unavailable." }}
            </p>
            <div class="hero-detail__abilities">
              <span v-for="ability in hero.abilities" :key="ability.code"
                ><strong>{{ ability.label }}</strong> {{ targetLabel(ability) }}</span
              >
              <span v-if="!hero.abilities.length">First ability unavailable</span>
            </div>
          </section>

          <section class="hero-detail__panel">
            <h2>Attributes</h2>
            <dl class="hero-detail__attributes">
              <div
                v-for="name in ATTRIBUTES"
                :key="name"
                :class="`hero-detail__attribute--${name}`"
              >
                <ItemIcon :icon="ATTRIBUTE_ICONS[name]" />
                <dt>{{ name }}</dt>
                <dd>{{ hero.attributes[name] }}</dd>
              </div>
            </dl>
          </section>

          <section class="hero-detail__panel">
            <h2>Equipment</h2>
            <HeroEquipmentPreview
              :key="heroId"
              :hero-id="heroId"
              @equipped="onEquipmentRead"
            />
            <dl v-if="combatBreakdown.length" class="hero-detail__equipment-stats">
              <div v-for="row in combatBreakdown" :key="row.label">
                <dt>{{ row.label }}</dt>
                <dd><HeroStatValue :stat="row.stat" :fallback="row.fallback" /></dd>
              </div>
            </dl>
          </section>

          <div class="hero-detail__panel hero-detail__actions">
            <p>Created {{ formattedCreatedAt }}</p>
            <UiButton
              :size="ButtonSize.SM"
              :variant="ButtonVariant.GHOST"
              @click="deletion.start"
              >Delete this hero</UiButton
            >
          </div>
        </div>
      </div>

      <HeroDeletionModal
        v-model="deletionOpen"
        :step="deletionStep"
        :hero-name="hero.name"
        :hero-class-label="heroClassLabel"
        :hero-count="heroCount"
        :closes-lobby="closesLobby"
        :session-id="activeSessionId"
        :deleting="deleting"
        :error="deletionError"
        @confirm="deletion.confirm"
        @view-session="deletion.viewSession"
      />
    </template>
  </div>
</template>

<style scoped lang="scss">
.hero-detail {
  display: grid;
  min-block-size: 0;
  min-inline-size: 0;
  grid-template-rows: minmax(0, 1fr);
  container-type: size;

  &__grid {
    display: grid;
    min-block-size: 0;
    gap: var(--space-2);
    grid-template-rows: auto minmax(0, 1fr);

    @container (width >= 39rem) or ((width >= 24rem) and (height < 15rem)) {
      grid-template: minmax(0, 1fr) / minmax(0, 0.9fr) minmax(0, 1.15fr);
      gap: var(--space-5);
    }
  }

  &__identity {
    display: grid;
    align-self: start;
    min-inline-size: 0;
    block-size: min(100%, 28rem);
    grid-template-rows: minmax(0, 1fr) auto auto;
    gap: var(--space-3);
    padding-bottom: var(--space-4);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-subtle);

    > :not(.hero-detail__portrait) {
      width: auto;
      margin-inline: var(--space-5);
    }
  }

  &__portrait {
    min-block-size: 0;
    padding-block: var(--space-5) var(--space-2);
    container-type: size;
  }

  &__identity dl {
    display: grid;
    gap: var(--space-1);
    margin-block: var(--space-2);

    div {
      display: flex;
      justify-content: space-between;
      gap: var(--space-3);
    }
  }

  &__identity dd {
    text-align: end;
  }

  dt {
    color: var(--color-text-muted);
  }

  dd {
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }

  &__panels {
    display: grid;
    align-content: start;
    gap: var(--space-6);
    padding: var(--space-1);
  }

  &__panel {
    display: grid;
    justify-items: start;
    gap: var(--space-3);

    & + & {
      border-top: var(--pixel) solid var(--color-border-subtle);
      padding-top: var(--space-5);
    }

    > p {
      max-width: 60ch;
      color: var(--color-text-muted);
    }
  }

  &__actions {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
  }

  &__equipment-stats {
    display: none;
  }

  &__abilities {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);

    span {
      padding: var(--space-1) var(--space-3);
      background: var(--color-surface-overlay);
      color: var(--color-text-muted);
    }

    strong {
      color: var(--color-text-highlight);
      font-family: var(--font-family-display);
      font-size: 1.25rem;
      font-weight: var(--font-weight-regular);
    }
  }

  // One colour per attribute, the one of its icon.
  &__attributes {
    display: grid;
    width: 100%;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 9.5rem), 1fr));
    gap: var(--space-4);

    > div {
      display: grid;
      grid-template-columns: auto 1fr;
      align-items: center;
      column-gap: var(--space-3);
    }

    .item-icon {
      grid-row: span 2;
    }

    dt {
      align-self: end;
      line-height: 1.2;
      text-transform: capitalize;
    }

    dd {
      align-self: start;
      color: var(--attribute-color);
      font-family: var(--font-family-display);
      font-size: var(--font-size-xl);
      line-height: 1;
    }
  }

  &__attribute {
    &--strength {
      --attribute-color: var(--color-danger);
    }
    &--endurance {
      --attribute-color: var(--color-success);
    }
    &--agility {
      --attribute-color: var(--color-text-highlight);
    }
    &--intelligence {
      --attribute-color: var(--color-mana);
    }
  }

  @container (width < 39rem) or (height < 24rem) {
    &__identity {
      block-size: auto;
      grid-template:
        "portrait progress" 3.25rem "stats stats" auto / minmax(0, 1fr)
        minmax(0, 1.2fr);
      gap: var(--space-1);
      padding: var(--space-1);

      > :not(.hero-detail__portrait) {
        margin: 0;
      }
    }

    &__portrait {
      grid-area: portrait;
      padding-block: 0;

      :deep(.hero-portrait-heading) {
        inset: 0 var(--space-1) auto;
        max-inline-size: none;
        justify-content: space-between;
      }

      :deep(.hero-portrait-heading h2) {
        overflow: hidden;
        font-size: var(--font-size-sm);
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      :deep(.ui-icon-button) {
        inline-size: 2rem;
        block-size: 2rem;
      }
    }

    &__progress {
      grid-area: progress;
      align-self: center;
      min-inline-size: 0;
      padding-inline: var(--space-1);
    }

    &__identity &__stats {
      grid-area: stats;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--space-1) var(--space-2);
      font-size: var(--font-size-xs);
      line-height: 1.2;

      div {
        display: block;
      }

      dd {
        text-align: start;
      }
    }

    &__actions {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @container (height < 13rem) {
    &__identity {
      grid-template-rows: auto auto;
    }

    &__progress {
      padding-block: var(--space-1);
      row-gap: 0;
      font-size: var(--font-size-xs);
    }

    &__identity &__stats {
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 2.45rem), 1fr));
      gap: var(--space-1);
      font-size: 0.75rem;
      line-height: 1.05;

      dt {
        overflow-wrap: anywhere;
      }

      :deep(.hero-stat-value__detail) {
        display: none;
      }
    }

    &__equipment-stats {
      display: grid;
      gap: var(--space-1);
      inline-size: 100%;

      div {
        display: flex;
        justify-content: space-between;
        gap: var(--space-2);
      }

      dd {
        text-align: end;
      }
    }
  }
}
</style>

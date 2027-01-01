<script setup lang="ts">
import { statLabel } from "~/features/reward/inventoryRules";
import { secondaryBonuses, maximums } from "~/features/reward/equipmentStats";
import AttributeEditor from "./AttributeEditor.vue";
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
import { ATTRIBUTE_ICONS } from "~/features/reward/itemLooks";
import type { InventoryItem } from "~/features/reward/types";
import CampScenery from "~/features/player/components/CampScenery.vue";
import HeroDeletionModal from "~/features/player/components/HeroDeletionModal.vue";
import HeroPortraitHeading from "~/features/player/components/HeroPortraitHeading.vue";
import HeroRenameModal from "~/features/player/components/HeroRenameModal.vue";
import HeroCombatStats from "~/features/player/components/HeroCombatStats.vue";
import HeroVitalGauges from "~/features/player/components/HeroVitalGauges.vue";
import HeroXpBar from "~/features/player/components/HeroXpBar.vue";
import NewGamePlusBadge from "~/features/player/components/NewGamePlusBadge.vue";
import { useHeroDeletion } from "~/features/player/composables/useHeroDeletion";
import { useHeroProgress } from "~/features/player/composables/useHeroProgress";
import { useHeroes } from "~/features/player/composables/useHeroes";
import type {
  HeroAbility,
  HeroClassOption,
  HeroSheet,
  LobbyHeroSheet,
} from "~/features/player/types";

const props = defineProps<{
  playerId: string;
  heroId: string;
  readOnly?: boolean;
  lobbyId?: string;
}>();
const canEdit = computed(() => !props.readOnly && !props.lobbyId);
const emit = defineEmits<{ deleted: [] }>();
const playerId = computed(() => props.playerId);
const heroId = computed(() => props.heroId);
const hero = ref<HeroSheet | null>(null);
const { heroes, load: loadHeroes, refresh: refreshHeroes } = useHeroes();
const heroCount = computed(() => heroes.value.length);
const equipped = ref<InventoryItem[]>();
const bonuses = computed(() =>
  hero.value?.attributePower && equipped.value
    ? secondaryBonuses(hero.value, equipped.value)
    : [],
);
const weaponBaseDamage = ref<number>();
const heroClass = ref<HeroClassOption | null>(null);
const loading = ref(true);
const renameOpen = ref(false);
const renameButton = ref<InstanceType<typeof UiIconButton> | null>(null);
const error = ref("");
const { success } = useToast();
const { progress, refresh: refreshProgress } = useHeroProgress();
const heroProgress = computed(() => hero.value && progress.value[hero.value.id]);

function onEquipmentRead(
  items: InventoryItem[] | undefined,
  damage: number | undefined,
) {
  equipped.value = items;
  weaponBaseDamage.value = damage;
}

const activeSession = computed(
  () => heroes.value.find(({ id }) => id === heroId.value)?.activeSession ?? null,
);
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
async function refreshHero(readRoster = loadHeroes) {
  const api = usePlayerApi();
  const { lobbyId } = props;
  const sheet: Promise<LobbyHeroSheet> = lobbyId
    ? api.getLobbyHeroSheet(lobbyId, heroId.value)
    : api
        .getHeroSheet(playerId.value, heroId.value)
        .then((hero) => ({ hero, equipment: null }));
  const [{ hero: loadedHero, equipment, activeWeaponBaseDamage }, heroClasses] =
    await Promise.all([
      sheet,
      api.listHeroClasses(),
      canEdit.value ? readRoster() : undefined,
    ]);
  hero.value = loadedHero;
  heroClass.value =
    heroClasses.find((item) => item.code === loadedHero.classCode) ?? null;
  if (lobbyId) {
    equipped.value = equipment?.map((item) => ({
      ...item,
      state: "EQUIPPED",
      quantity: 1,
      isEquipped: true,
      isReserved: false,
    }));
    const hasRightHandItem = equipment?.some((item) =>
      item.equippedSlots?.some((slot) => slot.name === "RIGHT_HAND"),
    );
    weaponBaseDamage.value =
      activeWeaponBaseDamage ?? (hasRightHandItem === false ? 0 : undefined);
  }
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
  success("Your hero is now called " + name + ".", { title: "Hero renamed" });
  await reloadSheet();
}

async function reloadSheet() {
  error.value = "";
  try {
    await refreshHero(refreshHeroes);
  } catch (cause) {
    error.value =
      cause instanceof GatewayError ? cause.message : "Unable to load this hero.";
  }
}

/** US-PLAYER-10: a running dungeon blocks deletion; a lobby is closed first. */
const deletion = useHeroDeletion(playerId, hero, activeSession, {
  deleteHero: (player, id) => usePlayerApi().deleteHero(player, id),
  refresh: () => refreshHero(refreshHeroes),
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
const limits = computed(() =>
  hero.value ? maximums(hero.value, equipped.value) : undefined,
);
</script>

<template>
  <div
    class="hero-detail"
    :class="{ 'hero-detail--read-only': !canEdit }"
    :inert="renameOpen"
  >
    <HeroRenameModal
      v-if="hero && canEdit"
      v-model="renameOpen"
      :player-id="playerId"
      :hero-id="hero.id"
      :hero-name="hero.name"
      @renamed="onRenamed"
    />

    <UiNotice v-if="error" class="hero-detail__notice" :tone="NoticeTone.DANGER">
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
          <DungeonHall class="hero-detail__portrait">
            <CampScenery view="portrait" />
            <HeroPortraitHeading :name="hero.name">
              <UiIconButton
                v-if="canEdit"
                ref="renameButton"
                label="Rename the hero"
                @click="renameOpen = true"
              >
                <UiPixelIcon name="pencil" />
              </UiIconButton>
            </HeroPortraitHeading>
            <EquippedHero
              :class-code="hero.classCode"
              :appearance="hero.appearance"
              :equipped="equipped"
              :fit="!canEdit"
              :label="hero.name + ' portrait'"
            />
          </DungeonHall>
          <HeroXpBar :progress="heroProgress ?? undefined">
            <template #level>
              <span>Level {{ hero.level }}</span>
              <NewGamePlusBadge :dungeon-level="hero.dungeonLevel" />
            </template>
          </HeroXpBar>
          <HeroVitalGauges
            :maximum-health="limits?.maxHp ?? hero.maximumHealth"
            :maximum-mana="limits?.maxMana"
          />
          <HeroCombatStats
            class="hero-detail__stats"
            :hero="hero"
            :equipped="equipped"
            :weapon-base-damage="weaponBaseDamage"
          >
            <div>
              <dt>Created</dt>
              <dd>{{ formattedCreatedAt }}</dd>
            </div>
          </HeroCombatStats>
          <UiButton
            v-if="canEdit"
            class="hero-detail__delete"
            :size="ButtonSize.SM"
            :variant="ButtonVariant.GHOST"
            full-width
            @click="deletion.start"
            >Delete this hero</UiButton
          >
        </aside>

        <div class="hero-detail__panels">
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
            <AttributeEditor
              v-if="canEdit && hero.allocated && hero.pointBudget"
              :key="hero.id"
              :hero-id="hero.id"
              :attributes="hero.attributes"
              :budget="hero.pointBudget"
              :allocated="hero.allocated"
              :locked="!!activeSession && activeSession.state !== 'Lobby'"
              @saved="reloadSheet"
            />
            <details v-if="bonuses.length" class="hero-detail__bonuses">
              <summary>Secondary stats</summary>
              <ul>
                <li v-for="bonus of bonuses" :key="bonus.stat">
                  {{ statLabel(bonus) }}
                </li>
              </ul>
            </details>
          </section>

          <section class="hero-detail__panel">
            <h2>Equipment</h2>
            <HeroEquipmentPreview
              :key="heroId"
              :hero-id="lobbyId ? undefined : heroId"
              :provided-equipment="lobbyId ? equipped : undefined"
              @equipped="onEquipmentRead"
            />
          </section>
        </div>
      </div>

      <HeroDeletionModal
        v-if="canEdit"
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
  gap: var(--space-5);

  &__grid {
    display: grid;
    gap: var(--space-6);

    @include bp.from("lg") {
      grid-template-columns: minmax(12rem, 0.9fr) minmax(0, 1.15fr);
      align-items: start;
    }
  }

  @media (min-width: 46rem) {
    &--read-only &__grid {
      grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.15fr);
      align-items: start;
    }
  }

  &__identity {
    position: relative;
    display: grid;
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
    block-size: clamp(6.5rem, 27dvh, 17rem);
    padding-block-end: clamp(0rem, 2dvh, 2rem);
  }

  &--read-only &__portrait {
    container-type: size;
  }

  &__stats {
    margin-block: var(--space-2);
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
    gap: var(--space-6);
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
  &__bonuses {
    width: 100%;
    summary {
      cursor: pointer;
      color: var(--color-text-highlight);
    }
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
      gap: var(--space-2);
      padding: var(--space-3) 0;
      list-style: none;
    }
  }

  &__attributes {
    display: grid;
    width: 100%;
    grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr));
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
}
</style>

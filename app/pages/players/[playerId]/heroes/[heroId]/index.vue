<script setup lang="ts">
import { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";
import { NoticeTone } from "~/shared/ui/UiNotice.vue";
import { useToast } from "~/shared/composables/useToast";
import { GatewayError } from "~/shared/utils/gateway";
import { usePlayerApi } from "~/features/player/api/playerApi";
import HeroEquipmentPreview from "~/features/reward/components/HeroEquipmentPreview.vue";
import DungeonHall from "~/components/DungeonHall.vue";
import EquippedHero from "~/features/reward/components/EquippedHero.vue";
import ItemIcon from "~/features/reward/components/ItemIcon.vue";
import { ATTRIBUTE_ICONS } from "~/features/reward/itemLooks";
import type { InventoryItem } from "~/features/reward/types";
import HeroDeletionModal from "~/features/player/components/HeroDeletionModal.vue";
import HeroRenameModal from "~/features/player/components/HeroRenameModal.vue";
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

definePageMeta({ layout: "default" });
useHead({ title: "Hero sheet" });

const route = useRoute();
const playerId = computed(() => String(route.params.playerId));
const heroId = computed(() => String(route.params.heroId));
const heroesPath = computed(
  () => "/players/" + encodeURIComponent(playerId.value) + "/heroes",
);
const hero = ref<HeroSheet | null>(null);
const heroSummary = ref<HeroSummary | null>(null);
const heroCount = ref(0);
const equipped = ref<InventoryItem[]>();
const heroClass = ref<HeroClassOption | null>(null);
const loading = ref(true);
const updatingSelection = ref(false);
const renameOpen = ref(false);
const error = ref("");
const { success } = useToast();
/** Tells the site header to read the roster again. */
const heroesVersion = useState("lantern.heroes.version", () => 0);
const { progress, refresh: refreshProgress } = useHeroProgress();

const isSelected = computed(() => heroSummary.value?.isSelected ?? false);
const activeSession = computed(() => heroSummary.value?.activeSession ?? null);
const isInActiveSession = computed(() => activeSession.value !== null);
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
const selectionLabel = computed(() => {
  if (isInActiveSession.value) return "Hero in session";
  return isSelected.value ? "✓ Hero selected" : "Select this hero";
});
const selectionActionLabel = computed(() =>
  isSelected.value ? "Deselect this hero" : "Select this hero",
);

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

async function toggleSelection() {
  if (!hero.value || isInActiveSession.value) return;

  updatingSelection.value = true;
  error.value = "";
  try {
    if (isSelected.value) {
      await usePlayerApi().deselectHero(playerId.value, hero.value.id);
      success(hero.value.name + " is no longer selected.", {
        title: "Hero deselected",
      });
    } else {
      await usePlayerApi().selectHero(playerId.value, hero.value.id);
      success(hero.value.name + " is ready for your next game.", {
        title: "Hero selected",
      });
    }
    heroesVersion.value++;
    await refreshHero();
  } catch (cause) {
    error.value =
      cause instanceof GatewayError
        ? cause.message
        : "Unable to update hero selection.";
  } finally {
    updatingSelection.value = false;
  }
}

async function onRenamed(name: string) {
  error.value = "";
  heroesVersion.value++;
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
  navigate: (path) => navigateTo(path),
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
  <div class="hero-detail">
    <header class="hero-detail__header">
      <div class="hero-detail__name">
        <h1>{{ hero?.name ?? "Hero" }}</h1>
        <UiButton
          v-if="hero"
          :size="ButtonSize.SM"
          :variant="ButtonVariant.GHOST"
          @click="renameOpen = true"
          >Rename</UiButton
        >
      </div>
      <NuxtLink :to="heroesPath">Back to my heroes</NuxtLink>
    </header>

    <HeroRenameModal
      v-if="hero"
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
      <section
        v-if="isInActiveSession"
        class="hero-detail__session-notice"
        aria-live="polite"
      >
        <div>
          <strong>{{ hero.name }} is engaged in an active session</strong>
          <span>Selection cannot be changed until the game ends.</span>
        </div>
      </section>

      <div class="hero-detail__grid">
        <aside
          class="hero-detail__identity"
          :class="{
            'hero-detail__identity--selected': isSelected,
            'hero-detail__identity--in-session': isInActiveSession,
          }"
        >
          <p v-if="isSelected" class="hero-detail__state">Selected</p>
          <p v-else-if="isInActiveSession" class="hero-detail__state">In session</p>
          <DungeonHall class="hero-detail__portrait" torches>
            <EquippedHero
              :class-code="hero.classCode"
              :appearance="hero.appearance"
              :equipped="equipped"
              :label="hero.name + ' portrait'"
            />
          </DungeonHall>
          <HeroXpBar v-if="progress[hero.id]" :progress="progress[hero.id]!" />
          <dl>
            <div>
              <dt>Class</dt>
              <dd>{{ heroClassLabel }}</dd>
            </div>
            <div>
              <dt>Level</dt>
              <dd>
                {{ hero.level }}
                <NewGamePlusBadge :dungeon-level="hero.dungeonLevel" />
              </dd>
            </div>
            <div>
              <dt>Health</dt>
              <dd>{{ hero.maximumHealth }} HP</dd>
            </div>
            <div v-if="hero.maximumMana !== undefined">
              <dt>Mana</dt>
              <dd>{{ hero.maximumMana }} MP</dd>
            </div>
            <div v-if="hero.attack !== undefined">
              <dt>Attack</dt>
              <dd>{{ hero.attack }}</dd>
            </div>
            <div v-if="hero.speed !== undefined">
              <dt>Speed</dt>
              <dd>{{ hero.speed }}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{{ formattedCreatedAt }}</dd>
            </div>
          </dl>
          <UiButton
            :variant="isSelected ? ButtonVariant.SUCCESS : ButtonVariant.PRIMARY"
            :busy="updatingSelection"
            :disabled="isInActiveSession"
            full-width
            :aria-label="selectionActionLabel"
            @click="toggleSelection"
            >{{ selectionLabel }}</UiButton
          >
          <UiButton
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
          </section>

          <section class="hero-detail__panel">
            <h2>Equipment</h2>
            <HeroEquipmentPreview
              :key="heroId"
              :hero-id="heroId"
              @equipped="equipped = $event"
            />
            <UiButton
              :to="heroesPath + '/' + encodeURIComponent(heroId) + '/inventory'"
              :variant="ButtonVariant.SECONDARY"
              >Open the inventory</UiButton
            >
          </section>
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
  gap: var(--space-5);

  &__header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2) var(--space-5);

    h1 {
      min-width: 0;
      font-size: var(--font-size-2xl);
      overflow-wrap: anywhere;
    }

    a {
      color: var(--color-text-muted);
    }
  }

  &__name {
    display: flex;
    min-width: 0;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
  }

  &__session-notice {
    padding: var(--space-4);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-accent);

    div {
      display: grid;
    }

    span {
      color: var(--color-text-muted);
    }
  }

  &__grid {
    display: grid;
    gap: var(--space-6);

    @include bp.from("lg") {
      grid-template-columns: 24rem minmax(0, 1fr);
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

    &--selected {
      box-shadow: var(--frame-accent);
    }

    > :not(.hero-detail__portrait, .hero-detail__state) {
      width: auto;
      margin-inline: var(--space-5);
    }
  }

  &__portrait {
    height: 22rem;
    padding-bottom: 3rem;
  }

  &__state {
    position: absolute;
    z-index: var(--z-content);
    top: var(--space-3);
    left: var(--space-3);
    padding: 0 var(--space-2);
    background: var(--color-accent);
    color: var(--color-text-inverse);
    font-family: var(--font-family-display);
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

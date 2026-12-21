<script setup lang="ts">
/**
 * The heads-up display of a run: a plate with the floor, the hero and the party in the top
 * corner, and a hotbar of the run's actions with their keys. Presentational: every action
 * is an event for the page.
 */
import type { DungeonPresence } from "../types";
import NewGamePlusBadge from "~/features/player/components/NewGamePlusBadge.vue";
import AudioMuteToggle from "~/shared/audio/AudioMuteToggle.vue";
import UiButton from "~/shared/ui/UiButton.vue";
import UiPixelIcon from "~/shared/ui/UiPixelIcon.vue";
import { ButtonSize, ButtonVariant } from "~/shared/ui/ui.types";

defineProps<{
  /** 1-based. */
  floor: number;
  floorCount: number;
  /** Of the run, not of the hero: a party plays at its highest level. */
  dungeonLevel?: number;
  turn: number;
  roomsVisited: number;
  roomsTotal: number;
  party: readonly { playerId: string; presence: DungeonPresence }[];
  selfPlayerId: string | null;
  /** The hero of this player is in the run: the bag can be opened. */
  hasHero: boolean;
  canBrowse: boolean;
  copied: boolean;
  /** Leaving means abandoning (or leaving) an active run, behind a confirmation. */
  mustAbandon: boolean;
}>();

defineEmits<{
  inventory: [];
  marketplace: [];
  leaderboard: [];
  share: [];
  leave: [];
}>();

const PRESENCE_LABELS: Record<DungeonPresence, string> = {
  connected: "here",
  disconnected: "connection lost",
  absent: "away — the party goes on",
  notJoined: "not arrived yet",
};

const leaveButton = ref<{ $el: HTMLElement } | null>(null);
defineExpose({ focusLeave: () => leaveButton.value?.$el.focus() });
</script>

<template>
  <header class="dungeon-hud">
    <div class="dungeon-hud__plate">
      <div class="dungeon-hud__heading">
        <div class="dungeon-hud__title">
          <h1 class="dungeon-hud__floor">
            Floor {{ floor
            }}<span v-if="floorCount > 1" class="dungeon-hud__of">
              / {{ floorCount }}</span
            >
          </h1>
          <NewGamePlusBadge :dungeon-level="dungeonLevel" />
        </div>
        <dl class="dungeon-hud__facts">
          <div>
            <dt>Turn</dt>
            <dd>{{ turn }}</dd>
          </div>
          <div>
            <dt>Rooms</dt>
            <dd>{{ roomsVisited }} / {{ roomsTotal }}</dd>
          </div>
        </dl>
      </div>

      <div class="dungeon-hud__hero">
        <slot name="hero" />
      </div>

      <section v-if="party.length > 1" class="dungeon-hud__party" aria-label="Party">
        <ul>
          <li
            v-for="(member, index) in party"
            :key="member.playerId"
            :class="`dungeon-hud__member--${member.presence}`"
          >
            <span class="dungeon-hud__presence" aria-hidden="true" />
            Member {{ index + 1
            }}{{ member.playerId === selfPlayerId ? " (you)" : "" }}:
            {{ PRESENCE_LABELS[member.presence] }}
          </li>
        </ul>
      </section>
    </div>

    <nav class="dungeon-hud__tools" aria-label="Run actions">
      <UiButton
        v-if="hasHero"
        class="dungeon-hud__tool"
        :variant="ButtonVariant.GHOST"
        :size="ButtonSize.SM"
        :disabled="!canBrowse"
        aria-haspopup="dialog"
        aria-keyshortcuts="I"
        title="Inventory (I)"
        @click="$emit('inventory')"
      >
        <template #icon><UiPixelIcon name="bag" /></template>
        <span class="dungeon-hud__label">Inventory</span>
        <kbd class="dungeon-hud__key" aria-hidden="true">I</kbd>
      </UiButton>
      <UiButton
        class="dungeon-hud__tool"
        :variant="ButtonVariant.GHOST"
        :size="ButtonSize.SM"
        :disabled="!canBrowse"
        aria-haspopup="dialog"
        aria-keyshortcuts="B"
        title="Marketplace (B)"
        @click="$emit('marketplace')"
      >
        <template #icon><UiPixelIcon name="coins" /></template>
        <span class="dungeon-hud__label">Marketplace</span>
        <kbd class="dungeon-hud__key" aria-hidden="true">B</kbd>
      </UiButton>
      <UiButton
        class="dungeon-hud__tool"
        :variant="ButtonVariant.GHOST"
        :size="ButtonSize.SM"
        :disabled="!canBrowse"
        aria-haspopup="dialog"
        aria-keyshortcuts="L"
        title="Leaderboard (L)"
        @click="$emit('leaderboard')"
      >
        <template #icon><UiPixelIcon name="trophy" /></template>
        <span class="dungeon-hud__label">Leaderboard</span>
        <kbd class="dungeon-hud__key" aria-hidden="true">L</kbd>
      </UiButton>
      <AudioMuteToggle class="dungeon-hud__tool" title="Mute sound (M)" />
      <UiButton
        class="dungeon-hud__tool"
        :variant="ButtonVariant.GHOST"
        :size="ButtonSize.SM"
        @click="$emit('share')"
      >
        <template #icon><UiPixelIcon name="share" /></template>
        <span class="dungeon-hud__label">{{ copied ? "Link copied" : "Share" }}</span>
      </UiButton>
      <UiButton
        v-if="mustAbandon"
        ref="leaveButton"
        class="dungeon-hud__tool dungeon-hud__tool--leave"
        :variant="ButtonVariant.GHOST"
        :size="ButtonSize.SM"
        @click="$emit('leave')"
      >
        <template #icon><UiPixelIcon name="door" /></template>
        <span class="dungeon-hud__label">Leave</span>
      </UiButton>
      <UiButton
        v-else
        class="dungeon-hud__tool dungeon-hud__tool--leave"
        :variant="ButtonVariant.GHOST"
        :size="ButtonSize.SM"
        to="/players/play"
      >
        <template #icon><UiPixelIcon name="door" /></template>
        <span class="dungeon-hud__label">Leave</span>
      </UiButton>
    </nav>
  </header>
</template>

<style scoped lang="scss">
// The night surface of the menus, in a notched pixel frame, over the board.
%hud-panel {
  background-color: color-mix(in srgb, var(--color-surface-base) 90%, transparent);
  box-shadow: var(--frame-strong), var(--shadow-md);
}

// A layer over the board that lets clicks through, except on its panels.
.dungeon-hud {
  position: absolute;
  z-index: var(--z-overlay);
  inset: 0;
  pointer-events: none;

  > * {
    pointer-events: auto;
  }

  // ---- Plate: top left ----------------------------------------------------------------
  &__plate {
    @extend %hud-panel;

    position: absolute;
    z-index: var(--z-overlay);
    top: calc(var(--space-2) + var(--pixel));
    left: calc(var(--space-2) + var(--pixel));
    display: grid;
    gap: var(--space-2);
    inline-size: min(16.5rem, calc(100% - 4.5rem - 3 * var(--space-2)));
    padding: var(--space-2) var(--space-3);

    @include bp.from("md") {
      top: calc(var(--space-4) + var(--pixel));
      left: calc(var(--space-4) + var(--pixel));
      inline-size: 18rem;
      gap: var(--space-3);
      padding: var(--space-3) var(--space-4);
    }
  }

  &__heading {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    padding-block-end: var(--space-2);
    border-block-end: var(--pixel) solid var(--color-border-subtle);
  }

  // The NG+ badge goes under the floor: beside it, it would overflow the plate on a phone.
  &__title {
    display: grid;
    gap: var(--space-1);
  }

  &__floor {
    margin: 0;
    color: var(--color-text-highlight);
    font-size: 1.75rem;
    line-height: 1;
    white-space: nowrap;

    @include bp.from("md") {
      font-size: var(--font-size-xl);
    }
  }

  &__of {
    color: var(--color-text-muted);
    font-size: 0.6em;
  }

  &__facts {
    display: flex;
    gap: var(--space-3);
    margin: 0;

    div {
      display: grid;
      justify-items: end;
    }

    dt {
      color: var(--color-text-muted);
      font-size: 0.6875rem;
      letter-spacing: 0.08em;
      line-height: 1.2;
      text-transform: uppercase;
    }

    dd {
      margin: 0;
      font-family: var(--font-family-display);
      font-size: 1.25rem;
      font-variant-numeric: tabular-nums;
      line-height: 1;
    }
  }

  &__hero {
    display: grid;
    gap: var(--space-2);

    &:empty {
      display: none;
    }

    // The XP of the menus, stretched to the plate and grooved like the gauges.
    :deep(.selected-hero-xp) {
      inline-size: auto;
    }

    :deep(.selected-hero-xp__name) {
      font-family: var(--font-family-display);
      font-size: 1.25rem;
      font-weight: var(--font-weight-regular);
      line-height: 1;
    }

    :deep(.hero-xp__bar) {
      flex: 1 1 4rem;
    }

    :deep(.hero-xp progress) {
      height: calc(2 * var(--pixel));
      margin: var(--pixel);
      background-color: var(--color-surface-sunken);
      box-shadow: var(--frame-subtle);
    }
  }

  &__party ul {
    display: grid;
    gap: var(--space-1);
    margin: 0;
    padding: var(--space-2) 0 0;
    border-block-start: var(--pixel) solid var(--color-border-subtle);
    // Not `none`: Safari would stop announcing the list.
    list-style-type: "";
    color: var(--color-text-muted);
    font-size: var(--font-size-xs);
  }

  &__presence {
    display: inline-block;
    inline-size: calc(2 * var(--pixel));
    block-size: calc(2 * var(--pixel));
    margin-inline-end: var(--space-1);
    background: var(--color-text-muted);
    vertical-align: middle;
  }

  // The colour only repeats the text label (ADR-FE-015).
  &__member--connected &__presence {
    background: var(--color-success);
  }

  &__member--disconnected &__presence {
    background: var(--color-accent);
  }

  // ---- Hotbar: a column of keys at the right edge, a row at the bottom left on desktop --
  &__tools {
    position: absolute;
    z-index: var(--z-overlay);
    top: calc(var(--space-2) + var(--pixel));
    right: calc(var(--space-2) + var(--pixel));
    display: flex;
    flex-direction: column;
    gap: var(--space-2);

    @include bp.from("lg") {
      top: auto;
      right: auto;
      bottom: calc(var(--space-4) + var(--pixel));
      left: calc(var(--space-4) + var(--pixel));
      flex-direction: row;
      padding: var(--space-2);
      background-color: color-mix(in srgb, var(--color-surface-base) 90%, transparent);
      box-shadow: var(--frame-strong), var(--shadow-md);
    }
  }

  // A square key: the icon alone on a phone, the icon over its name on a desktop.
  &__tools &__tool {
    position: relative;
    flex-direction: column;
    gap: var(--space-1);
    inline-size: 2.75rem;
    min-block-size: 2.75rem;
    margin: 0;
    padding: 0;
    background-color: color-mix(in srgb, var(--color-surface-base) 90%, transparent);
    box-shadow: var(--frame-strong);
    font-size: 1rem;

    :deep(.ui-pixel-icon) {
      inline-size: 1.375rem;
      block-size: 1.375rem;
    }

    &:hover:not(:disabled) {
      background-color: var(--color-surface-overlay);
      box-shadow: var(--frame-accent);
      color: var(--color-text-highlight);
    }

    @include bp.from("lg") {
      inline-size: 5.5rem;
      min-block-size: 3.75rem;
      padding: var(--space-2) var(--space-1) var(--space-1);
      background-color: var(--color-surface-raised);
    }
  }

  &__tools &__tool--leave:hover:not(:disabled) {
    box-shadow: var(--frame-danger);
    color: var(--color-danger);
  }

  // The names are read by assistive technology everywhere, shown on a desktop only. The
  // whole label box leaves the flow on a phone, so that the icon stays centred.
  &__tools &__tool :deep(.ui-button__label) {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;

    @include bp.from("lg") {
      position: static;
      inline-size: auto;
      block-size: auto;
      overflow: visible;
      clip-path: none;
      font-size: 1rem;
      line-height: 1;
    }
  }

  &__key {
    display: none;

    @include bp.from("lg") {
      position: absolute;
      top: var(--space-1);
      right: var(--space-1);
      display: block;
      min-inline-size: 1.125rem;
      padding: 0 var(--space-1);
      background: var(--color-surface-sunken);
      box-shadow: var(--frame-subtle);
      color: var(--color-text-muted);
      font-family: var(--font-family-display);
      font-size: 0.875rem;
      line-height: 1.2;
      text-align: center;
    }
  }

  // The mute key's own letter.
  &__tool.audio-mute-toggle::after {
    @include bp.from("lg") {
      position: absolute;
      top: var(--space-1);
      right: var(--space-1);
      min-inline-size: 1.125rem;
      padding: 0 var(--space-1);
      background: var(--color-surface-sunken);
      box-shadow: var(--frame-subtle);
      color: var(--color-text-muted);
      font-family: var(--font-family-display);
      font-size: 0.875rem;
      line-height: 1.2;
      content: "M";
    }
  }
}
</style>

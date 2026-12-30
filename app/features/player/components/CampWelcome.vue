<script setup lang="ts">
import { ButtonSize } from "~/shared/ui/UiButton.vue";
import type { HeroGear } from "../equipmentLook";
import type { HeroAppearance, HeroClassCode } from "../heroLook";
import HeroSprite from "./HeroSprite.vue";

const classPreviews: {
  code: HeroClassCode;
  name: string;
  role: string;
  appearance: Partial<HeroAppearance>;
  gear: HeroGear;
}[] = [
  {
    code: "warrior",
    name: "Warrior",
    role: "Front line",
    appearance: { skinTone: 3, hairColor: 5 },
    gear: {
      outfit: { style: "fstr", variant: 2 },
      weapon: { style: "sw01", variant: 5 },
      shield: { style: "sh01", variant: 4 },
    },
  },
  {
    code: "shaman",
    name: "Shaman",
    role: "Totem support",
    appearance: { skinTone: 6, hairStyle: "dap1", hairColor: 2 },
    gear: {
      outfit: { style: "pfpn", variant: 1 },
      weapon: { style: "mc01", variant: 1 },
    },
  },
  {
    code: "mage",
    name: "Mage",
    role: "Ranged magic",
    appearance: { skinTone: 8, hairColor: 12 },
    gear: {
      outfit: { style: "pfpn", variant: 3 },
      weapon: { style: "wand", variant: 2 },
    },
  },
];
</script>

<template>
  <section class="camp-welcome scroll-pane" aria-labelledby="camp-welcome-title">
    <div class="camp-welcome__content">
      <div class="camp-welcome__intro">
        <h1 id="camp-welcome-title">Your first hero</h1>
        <p>
          Choose your class, customize your hero and head into the dungeon solo or with
          friends.
        </p>
        <UiButton to="/players/me/heroes/new" :size="ButtonSize.LG"
          >Create a hero</UiButton
        >
      </div>

      <ul class="camp-welcome__classes" aria-label="Hero classes">
        <li v-for="heroClass in classPreviews" :key="heroClass.code">
          <HeroSprite
            :class-code="heroClass.code"
            :appearance="heroClass.appearance"
            :gear="heroClass.gear"
            :scale="4"
            animated
          />
          <strong>{{ heroClass.name }}</strong>
          <span>{{ heroClass.role }}</span>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped lang="scss">
.camp-welcome {
  display: grid;
  flex: 1;
  align-items: safe center;
  padding: clamp(var(--space-3), 4vw, var(--space-8));
  text-shadow: 0 2px 6px var(--color-surface-base);

  &__content {
    display: grid;
    align-items: center;
    gap: clamp(var(--space-5), 4vw, var(--space-8));
    inline-size: 100%;
    max-inline-size: 65rem;
    margin-inline: auto;
  }

  &__intro {
    display: grid;
    justify-items: start;
    gap: var(--space-4);
  }

  h1 {
    font-size: clamp(2.5rem, 5vw, 4.5rem);
  }

  p {
    max-inline-size: 32ch;
    font-size: clamp(var(--font-size-md), 2vw, var(--font-size-lg));
    line-height: 1.5;
  }

  .ui-button {
    text-shadow: none;
  }

  &__classes {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    padding: 0;
    margin: 0;
    list-style: none;
    text-align: center;
  }

  li {
    display: grid;
    justify-items: center;
    // Let the clear edges of the sprite canvases overlap on narrow layouts.
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    gap: var(--space-1);
  }

  .hero-sprite {
    inline-size: clamp(6rem, 14vw, 12rem);
    block-size: auto;
    filter: drop-shadow(0 5px 5px rgb(12 8 14 / 82%));
  }

  strong {
    color: var(--color-text-highlight);
    font: var(--font-weight-regular) var(--font-size-xl) / 1 var(--font-family-display);
  }

  li span {
    font-size: var(--font-size-sm);
  }

  @media (min-width: 48rem) {
    &__content {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
    }
  }

  @media (max-width: 47.99rem) {
    &__intro {
      justify-items: center;
      text-align: center;
    }
  }
}
</style>

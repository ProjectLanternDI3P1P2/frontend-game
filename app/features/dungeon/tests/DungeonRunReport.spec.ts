import { mount } from "@vue/test-utils";
import { expect, it } from "vitest";
import DungeonRunReport from "../components/DungeonRunReport.vue";
import type { RunRecapDetails } from "../composables/useRunRecap";
import fixture from "./fixtures/run-DGPEAP9GWJKZF.json";

it("shows the party's real level, XP bar, run gains and confirmed combat contributions", () => {
  const details: RunRecapDetails = {
    session: null,
    rewards: null,
    progress: {
      hero: {
        heroId: "hero",
        level: 4,
        xpIntoLevel: 2680,
        xpForNextLevel: 5200,
        lastCombatId: "fight",
        lastCombatXp: 118,
        runXp: 956,
      },
    },
    combat: {
      runId: fixture.id,
      isComplete: true,
      lastCombatEndedAt: null,
      totals: {
        combats: 2,
        victories: 1,
        defeats: 1,
        rounds: 6,
        damageDealt: 120,
        damageTaken: 24,
        healingDone: 12,
        manaRestored: 10,
        enemiesDefeated: 1,
        bossesDefeated: 1,
        subBossesDefeated: 0,
        criticalHits: 2,
        attacks: 2,
        abilitiesUsed: 2,
        itemsUsed: 2,
      },
      heroes: [
        {
          heroId: "hero",
          name: "Aster",
          classCode: "warrior",
          level: 3,
          damageDealt: 120,
          healingDone: 12,
          wonCombatIds: [],
        },
      ],
    },
  };
  const view = mount(DungeonRunReport, {
    props: {
      run: {
        ...fixture,
        status: "lost",
        heroes: [{ heroId: "hero", currentHp: 0, currentMana: 0, ghost: true }],
      },
      details,
    },
    global: { stubs: { HeroPortraitPlaceholder: true } },
  });
  const hero = view.get('[data-cy="recap-hero"]');
  expect(hero.text()).toContain("Aster");
  expect(hero.text()).toContain("Knocked out");
  expect(hero.text()).toContain("Lv 4");
  expect(hero.text()).toContain("2680 / 5200 XP");
  expect(hero.text()).toContain("+956 XP");
  expect(hero.get("progress").attributes("value")).toBe("2680");
  expect(view.text()).toContain("Damage dealt");
  expect(view.text()).toContain("Party XP credited");
  view.unmount();
});

it("does not replace missing XP, loot and combat statistics with invented zero totals", () => {
  const view = mount(DungeonRunReport, {
    props: {
      run: {
        ...fixture,
        status: "won",
        heroes: [{ heroId: "hero", currentHp: 42, currentMana: 12 }],
      },
    },
  });
  expect(view.text()).toContain("Combat statistics are unavailable");
  expect(view.text()).toContain("XP unavailable");
  expect(view.text()).not.toContain("Lv 1");
  expect(view.text()).not.toContain("+0 XP");
  view.unmount();
});

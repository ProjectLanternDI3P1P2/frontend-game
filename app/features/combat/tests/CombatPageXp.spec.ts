import { flushPromises, mount } from "@vue/test-utils";
import * as vue from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HeroProgress } from "~/features/player/types";
import FightPage from "~/pages/combat/[fightId].vue";
import { fetchFight, onFightChanged } from "../api/combatApi";
import type { Combatant, FightResponse, FightStatus } from "../types";

const getProgress = vi.fn<(ids: string[]) => Promise<HeroProgress[]>>();
vi.mock("~/features/player/api/heroProgressApi", () => ({
  useHeroProgressApi: () => ({ getProgress }),
}));
vi.mock("../api/combatApi", () => ({
  fetchFight: vi.fn(),
  submitFightAction: vi.fn(),
  onFightChanged: vi.fn(),
  leaveCombat: vi.fn(),
}));

const hero: Combatant = {
  combatantId: "fighter-1",
  side: "Hero",
  externalId: "aldric",
  name: "Aldric",
  level: 1,
  hp: 50,
  maxHp: 50,
  mana: 0,
  maxMana: 0,
  effects: [],
  abilities: [],
  items: [],
} as unknown as Combatant;
const lyra = { ...hero, combatantId: "fighter-2", externalId: "lyra", name: "Lyra" };

const fight = (status: FightStatus, heroes = [hero]) =>
  ({
    fightId: "fight",
    dungeonRunId: "run",
    status,
    encounter: "Ordinary",
    floor: 1,
    round: 3,
    activeCombatantId: null,
    heroes,
    monsters: [],
    events: [],
    deadlineUtc: null,
  }) as unknown as FightResponse;

const xp = (overrides: Partial<HeroProgress> = {}): HeroProgress => ({
  heroId: "aldric",
  level: 1,
  xpIntoLevel: 900,
  xpForNextLevel: 1000,
  lastCombatId: "older",
  lastCombatXp: 50,
  ...overrides,
});
const credited = xp({ xpIntoLevel: 940, lastCombatId: "fight", lastCombatXp: 118 });

const Link = {
  props: { to: [String, Object], replace: Boolean },
  template: '<a href="#"><slot /></a>',
};

async function show(status: FightStatus, heroes = [hero]) {
  vi.mocked(fetchFight).mockResolvedValue(fight(status, heroes));
  const page = mount(FightPage, {
    attachTo: document.body,
    global: {
      stubs: {
        CombatScene: true,
        CombatTurnOrder: true,
        NuxtLink: Link,
      },
    },
  });
  await flushPromises();
  return page;
}

describe("XP on the fight page", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    for (const name of ["computed", "ref", "watch", "nextTick", "onMounted"] as const)
      vi.stubGlobal(name, vue[name]);
    vi.stubGlobal("definePageMeta", vi.fn());
    vi.stubGlobal("useHead", vi.fn());
    vi.stubGlobal("useRouter", () => ({
      options: { history: { state: { lanternDungeonPlayer: "me" } } },
    }));
    vi.stubGlobal("useRoute", () => ({ params: { fightId: "fight" }, query: {} }));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it("shows the bar of a hero of the panel, by its Player id", async () => {
    getProgress.mockResolvedValue([xp()]);
    const page = await show("Active");

    expect(getProgress.mock.calls[0]![0]).toEqual(["aldric"]);
    expect(page.get(".combat-panel__member .hero-xp").text()).toContain(
      "900 / 1000 XP",
    );
    page.unmount();
  });

  it("plays on without a bar nor an error when the request fails", async () => {
    getProgress.mockRejectedValue(new Error("down"));
    const page = await show("Active");

    expect(page.find(".combat-panel__member").exists()).toBe(true);
    expect(page.find(".hero-xp").exists()).toBe(false);
    expect(page.find('[role="alert"]').exists()).toBe(false);
    page.unmount();
  });

  it("shows the XP won once it arrives, on the third try", async () => {
    getProgress
      .mockResolvedValueOnce([xp()])
      .mockResolvedValueOnce([xp()])
      .mockResolvedValue([credited]);
    const page = await show("Victory");
    const gains = page.get(".combat-page__xp");

    // The way out never waits for it.
    expect(page.get(".combat-page__continue").text()).toBe("Continue");
    expect(gains.text()).not.toContain("+");

    await vi.advanceTimersByTimeAsync(2000);
    expect(gains.get("p").text()).toBe("Aldric +118 XP");
    expect(gains.get(".hero-xp").text()).toContain("940 / 1000 XP");

    await vi.advanceTimersByTimeAsync(20_000);
    expect(getProgress).toHaveBeenCalledTimes(3);
    expect(gains.text()).not.toContain("on its way");
    page.unmount();
  });

  it("gives the focus to Continue at once, without waiting for the XP", async () => {
    getProgress.mockReturnValue(new Promise(() => undefined));
    const page = await show("Victory");

    expect(document.activeElement).toBe(page.get(".combat-page__continue").element);
    expect(page.getComponent(Link).props()).toEqual({
      to: {
        path: "/dungeon/run",
        query: { playerId: "me" },
        state: { lanternFinishedCombat: "fight" },
      },
      replace: true,
    });
    page.unmount();
  });

  it("shows the gain of each hero of the party, credited at different tries", async () => {
    const lyraXp = (lastCombatId: string) =>
      xp({ heroId: "lyra", lastCombatId, lastCombatXp: 118 });
    getProgress
      .mockResolvedValueOnce([credited, lyraXp("older")])
      .mockResolvedValue([credited, lyraXp("fight")]);
    const page = await show("Victory", [hero, lyra]);
    await vi.advanceTimersByTimeAsync(1000);

    expect(page.findAll(".combat-page__xp p").map((p) => p.text())).toEqual([
      "Aldric +118 XP",
      "Lyra +118 XP",
    ]);
    expect(getProgress).toHaveBeenCalledTimes(2);
    page.unmount();
  });

  it.each([
    [118, "Aldric +118 XP"],
    [117, "Aldric +118 XP Level up!"],
  ])("with %i XP into the new level, says: %s", async (xpIntoLevel, text) => {
    getProgress.mockResolvedValue([
      xp({ level: 2, xpIntoLevel, lastCombatId: "fight", lastCombatXp: 118 }),
    ]);
    const page = await show("Victory");

    expect(page.get(".combat-page__xp p").text()).toBe(text);
    page.unmount();
  });

  it("says that the XP is on its way when it never arrives", async () => {
    getProgress.mockResolvedValue([xp()]);
    const page = await show("Victory");
    await vi.advanceTimersByTimeAsync(15_000);

    expect(page.get(".combat-page__xp p").text()).toBe("Aldric XP on its way…");
    page.unmount();
  });

  it("stops asking when the page is left", async () => {
    getProgress.mockResolvedValue([xp()]);
    const page = await show("Victory");
    page.unmount();
    await vi.advanceTimersByTimeAsync(20_000);

    expect(getProgress).toHaveBeenCalledOnce();
  });

  it("promises no XP after a defeat, and does not wait for any", async () => {
    let push: ((state: FightResponse) => void) | null = null;
    vi.mocked(onFightChanged).mockImplementation((listener) => (push = listener));
    getProgress.mockResolvedValue([xp()]);
    const page = await show("Active");
    push!({ ...fight("Defeat"), turn: 9 });
    await vi.advanceTimersByTimeAsync(20_000);

    expect(page.find(".combat-page__outcome").exists()).toBe(true);
    expect(page.find(".combat-page__xp").exists()).toBe(false);
    expect(getProgress).toHaveBeenCalledOnce();
    page.unmount();
  });
});

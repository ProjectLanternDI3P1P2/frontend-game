import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  AchievementsPage,
  HeroAchievement,
  HeroStatistic,
  StatisticsPage,
} from "../api/leaderboardApi";
import LeaderboardHud from "../components/LeaderboardHud.vue";
import { displayTime } from "../ranking";
import { statisticFormatter } from "../journal";

const { get, getAccount } = vi.hoisted(() => ({ get: vi.fn(), getAccount: vi.fn() }));
const accountPath = "leaderboard/players/me/achievements";
vi.mock("~/shared/composables/useGateway", () => ({
  useGateway: () => ({
    get: (path: string, options: unknown) =>
      path === accountPath ? getAccount(path, options) : get(path, options),
  }),
}));

const heroes = [
  { id: "private-one", name: "Oak", classCode: "mage", isSelected: false },
  { id: "private-two", name: "Pine", classCode: "warrior", isSelected: true },
];
const ranking = {
  entries: [],
  me: [],
  catalogue: [],
  page: 1,
  totalCount: 0,
  pageSize: 50,
};
const asOf = "2026-03-26T14:00:00Z";
const statsButton = ".ranking__views button:nth-of-type(2)";
const achievementsButton = ".ranking__views button:last-child";
const accountButton = ".scopes button:last-child";
const heroButton = ".scopes button:first-of-type";

function statistics(heroId = "private-two", category = 1): StatisticsPage {
  const items = Array.from({ length: 312 }, (_, i): HeroStatistic => {
    const family = Math.floor((i * 17) / 312) + 1;
    return {
      number: i + (i > 260 ? 19 : 1),
      category: family,
      key: "metric_" + i,
      label: i === 311 ? "Étage panoramique" : "Metric " + i,
      family: "Family " + family,
      scope: "hero",
      unit: "number",
      status: category === family ? "available" : "notRequested",
      values: category === family ? [{ label: null, value: String(i) }] : [],
    };
  });
  return { heroId, asOf, category, items };
}

function achievement(
  statKey: string,
  extra: Partial<HeroAchievement> = {},
): HeroAchievement {
  return {
    achievementId: statKey,
    statKey,
    version: 1,
    label: "Titre",
    complete: true,
    target: 10,
    value: 1,
    grantedAt: null,
    retired: false,
    unlockRate: null,
    ...extra,
  };
}

beforeEach(() => {
  sessionStorage.clear();
  get.mockReset().mockResolvedValueOnce(ranking);
  getAccount.mockReset().mockResolvedValue({ items: [], asOf: null });
});
afterEach(() => {
  sessionStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("personal journal in the ranking HUD", () => {
  it("uses the current roster even without ranks and searches all 312 labels before fetching another family", async () => {
    get.mockResolvedValueOnce(heroes).mockResolvedValueOnce(statistics());
    const view = mount(LeaderboardHud, { attachTo: document.body });
    await flushPromises();
    expect(view.text()).toContain("No heroes are ranked");
    expect(get).toHaveBeenCalledTimes(1);
    await view.get(statsButton).trigger("click");
    await flushPromises();
    expect(get).toHaveBeenNthCalledWith(2, "player/me/heroes", {
      signal: expect.any(AbortSignal),
    });
    expect(get).toHaveBeenLastCalledWith(
      "leaderboard/players/me/heroes/private-two/statistics/explorer",
      {
        query: { category: 1, locale: "en" },
        signal: expect.any(AbortSignal),
        cache: "no-store",
      },
    );
    expect(view.get<HTMLSelectElement>("#journal-hero").element.value).toBe("1");
    expect(view.findAll("#journal-family option")).toHaveLength(17);
    expect(view.get(".summary").text()).toContain("19 / 312");
    expect(view.findAll(".statistics li")).toHaveLength(19);
    expect(view.html()).not.toContain("private-two");
    await view.get("#journal-search").setValue("not a metric");
    expect(view.text()).toContain("No matches.");
    await view.get("#journal-search").setValue("  ETAGE  ");
    expect(view.findAll(".statistics li")).toHaveLength(1);
    expect(view.get(".statistics li").text()).toContain("Family 17");
    expect(view.text()).not.toContain("Unavailable");
    expect(get).toHaveBeenCalledTimes(3);
    get.mockResolvedValueOnce(statistics("private-two", 17));
    await view.get(".statistics button").trigger("click");
    await flushPromises();
    expect(get.mock.lastCall?.[1].query).toEqual({ category: 17, locale: "en" });
    expect(view.get<HTMLInputElement>("#journal-search").element.value).toBe("");
    expect(view.get("#statistic-330").text()).toContain("311");
    expect(document.activeElement?.id).toBe("statistic-330");
    await view.get("#journal-family").setValue("8");
    expect(get.mock.lastCall?.[1].query.category).toBe(8);
    expect(sessionStorage.getItem("lantern.ranking.filters")).not.toContain("private");
    view.unmount();
  });

  it("shows measured zeroes, missing or partial readings and all breakdown labels in French", async () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("fr-CA");
    const page = statistics("private-one");
    Object.assign(page.items[1]!, {
      scope: "wallet",
      unit: "gold",
      status: "partial",
      values: [{ label: "Or acquis", value: "12.50" }],
    });
    Object.assign(page.items[2]!, {
      scope: "account",
      status: "unavailable",
      values: [],
    });
    Object.assign(page.items[3]!, { status: "partial", values: [] });
    Object.assign(page.items[4]!, {
      unit: "ratio",
      values: [
        { label: "Étage 1", value: "0.25" },
        { label: "Étage 2", value: "0.125" },
      ],
    });
    get.mockResolvedValueOnce(heroes).mockResolvedValueOnce(page);
    const view = mount(LeaderboardHud, { props: { preferredHeroId: "private-one" } });
    await view.get(statsButton).trigger("click");
    await flushPromises();
    expect(get.mock.lastCall?.[1].query.locale).toBe("en");
    expect(view.get(".journal__publication time").text()).toBe(
      `Publication du ${displayTime(asOf, "fr-FR")}`,
    );
    expect(view.get("#statistic-1 .statistics__reading").text()).toBe("0");
    expect(view.get("#statistic-2").text()).toContain("Portefeuille");
    expect(view.get("#statistic-2").text()).toContain("12,5 or");
    expect(view.get("#statistic-2").text()).toContain("Or acquis");
    expect(view.get("#statistic-2").text()).toContain("Données partielles");
    expect(view.get("#statistic-3").text()).toContain("Compte");
    expect(view.get("#statistic-3 .statistics__reading").text()).toBe("Indisponible");
    expect(view.get("#statistic-4 .statistics__reading").text()).toBe(
      "Données partielles",
    );
    expect(view.findAll("details dt").map((item) => item.text())).toEqual([
      "Étage 1",
      "Étage 2",
    ]);
    expect(
      view.findAll("details dd").map((item) => item.text().replace(/\s/g, "")),
    ).toEqual(["25%", "12,5%"]);
    view.unmount();
  });

  it("discards previous hero and view data immediately, cancels slow requests and pauses ranking refreshes", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const slow = Promise.withResolvers<StatisticsPage>();
    const earlier = Promise.withResolvers<AchievementsPage>();
    get
      .mockResolvedValueOnce(heroes)
      .mockResolvedValueOnce(statistics())
      .mockReturnValueOnce(slow.promise)
      .mockReturnValueOnce(earlier.promise);
    const view = mount(LeaderboardHud);
    await view.get(statsButton).trigger("click");
    await flushPromises();
    expect(view.find("#statistic-1").exists()).toBe(true);
    await view.get("#journal-hero").setValue("0");
    expect(view.text()).toContain("Loading your journal");
    expect(view.find("#statistic-1").exists()).toBe(false);
    const first = get.mock.lastCall?.[1].signal;
    await view.get(achievementsButton).trigger("click");
    expect(first.aborted).toBe(true);
    expect(get).toHaveBeenLastCalledWith(
      "leaderboard/players/me/heroes/private-one/achievements",
      { signal: expect.any(AbortSignal), cache: "no-store" },
    );
    const second = get.mock.lastCall?.[1].signal;
    get.mockResolvedValueOnce({ items: [achievement("level")], asOf });
    await view.get("#journal-hero").setValue("1");
    await flushPromises();
    expect(second.aborted).toBe(true);
    expect(view.text()).toContain("On the rise");
    slow.resolve(statistics("private-one"));
    earlier.resolve({ items: [achievement("bosses_killed")], asOf });
    await flushPromises();
    await vi.advanceTimersByTimeAsync(60_000);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(get).toHaveBeenCalledTimes(6);
    expect(view.text()).not.toContain("Boss hunter");
    expect(view.text()).not.toContain("Metric 0");
    expect(view.text()).toContain("On the rise");
    get.mockResolvedValueOnce(ranking);
    await view.get(".ranking__views button:first-of-type").trigger("click");
    await flushPromises();
    expect(get.mock.lastCall?.[0]).toBe("leaderboard/heroes");
    expect(view.text()).not.toContain("On the rise");
    view.unmount();
  });

  it("aborts pending reads on close and refuses mismatched publications, including on manual refresh", async () => {
    get
      .mockResolvedValueOnce(heroes)
      .mockResolvedValueOnce(statistics("private-one"))
      .mockResolvedValueOnce(statistics("private-two", 4))
      .mockResolvedValueOnce(statistics());
    const view = mount(LeaderboardHud);
    await view.get(statsButton).trigger("click");
    await flushPromises();
    for (let i = 0; i < 2; i++) {
      expect(view.get('[role="alert"]').text()).toContain("Could not load this page");
      expect(view.find(".statistics").exists()).toBe(false);
      await view.get('[role="alert"] button').trigger("click");
      await flushPromises();
    }
    expect(view.find(".statistics").exists()).toBe(true);
    get.mockReturnValueOnce(Promise.withResolvers<StatisticsPage>().promise);
    await view.get(".journal__publication button").trigger("click");
    expect(view.find(".statistics").exists()).toBe(false);
    const signal = get.mock.lastCall?.[1].signal;
    view.unmount();
    expect(signal.aborted).toBe(true);
  });

  it("retries roster failure without disclosing gateway errors and handles empty accounts", async () => {
    get.mockRejectedValueOnce(new Error("sensitive")).mockResolvedValueOnce([]);
    const view = mount(LeaderboardHud);
    await view.get(achievementsButton).trigger("click");
    await flushPromises();
    expect(view.get('[role="alert"]').text()).toContain("Could not load your heroes");
    expect(view.text()).not.toContain("sensitive");
    await view.get('[role="alert"] button').trigger("click");
    await flushPromises();
    expect(view.get(heroButton).attributes("disabled")).toBeDefined();
    expect(view.get(accountButton).attributes("aria-pressed")).toBe("true");
    expect(view.text()).toContain("This account has no published achievements yet");
    expect(get).toHaveBeenCalledTimes(3);
    view.unmount();
  });

  it("uses the first owned hero if none selected, handles empty publications and recovers from denial", async () => {
    get
      .mockResolvedValueOnce([heroes[0]])
      .mockResolvedValueOnce({
        heroId: "private-one",
        category: 1,
        items: [],
        asOf: null,
      })
      .mockRejectedValueOnce(new Error("forbidden details"))
      .mockResolvedValueOnce({ items: [], asOf: null });
    const view = mount(LeaderboardHud, { props: { preferredHeroId: "someone-else" } });
    await view.get(statsButton).trigger("click");
    await flushPromises();
    expect(view.text()).toContain("No statistics published yet");
    expect(get.mock.lastCall?.[0]).toContain("private-one/statistics");
    await view.get(achievementsButton).trigger("click");
    await flushPromises();
    expect(view.text()).not.toContain("forbidden details");
    await view.get('[role="alert"] button').trigger("click");
    await flushPromises();
    expect(view.text()).toContain("no published achievements yet");
    view.unmount();
  });
});

describe("achievement rules", () => {
  it("translates all 36 current definitions and keeps server titles for future versions", async () => {
    const keys = [
      "dungeons_started",
      "dungeons_completed",
      "games_completed",
      "total-xp",
      "level",
      "max_levels_per_award",
      "best_run_xp",
      "best_win_streak",
      "recovery_wins",
      "solo_wins",
      "party_wins",
      "full_party_wins",
      "last_survivor_wins",
      "winning_teammates",
      "wins_with_same_teammate",
      "hosted_wins",
      "highest_difficulty_won",
      "above_level_wins",
      "bosses_killed",
      "secondary_bosses_killed",
      "monster_types_defeated",
      "one_hp_wins",
      "podium_finishes",
      "flawless_combat_wins",
      "no_damage_wins",
      "no_consumable_wins",
      "max_kills_one_action",
      "critical_hits",
      "best_dodge_streak",
      "emergency_heals",
      "ally_healing",
      "secret_rooms",
      "full_floors",
      "chests_opened",
      "legendary_items",
      "distinct_items",
    ];
    get
      .mockResolvedValueOnce(heroes)
      .mockResolvedValueOnce({ items: keys.map((key) => achievement(key)), asOf });
    const view = mount(LeaderboardHud);
    await view.get(achievementsButton).trigger("click");
    await flushPromises();
    expect(view.findAll(".achievements li")).toHaveLength(36);
    expect(view.text()).not.toContain("Titre");
    expect(view.text()).toContain("Heals on allies at 20% HP or less");
    expect(view.text()).toContain("First aid");
    expect(view.text()).toContain("Area master");
    expect(view.text()).toContain("Empty pockets");
    get.mockResolvedValueOnce({
      items: [achievement("distinct_items", { version: 2, labelEn: "New title" })],
      asOf,
    });
    await view.get(".journal__publication button").trigger("click");
    await flushPromises();
    expect(view.get(".achievements h3").text()).toBe("New title");
    view.unmount();
  });

  it("uses grants only, preserves retired awards, filters by status and condition and never invents missing progress", async () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("fr-FR");
    const items = [
      achievement("chests_opened", {
        label: "Chasseur de trésors",
        grantedAt: asOf,
        value: 51,
        target: 50,
        unlockRate: 0.25,
      }),
      achievement("critical_hits", { label: "Œil de lynx", value: 12, target: 10 }),
      achievement("level", { label: "Ascension", value: 0 }),
      achievement("max_kills_one_action", {
        label: "Maître de zone",
        complete: false,
        value: null,
      }),
      achievement("retired", {
        labelEn: "Archivist",
        grantedAt: asOf,
        retired: true,
        unlockRate: 0.8,
      }),
    ];
    get.mockResolvedValueOnce(heroes).mockResolvedValueOnce({ items, asOf });
    const view = mount(LeaderboardHud);
    await view.get(achievementsButton).trigger("click");
    await flushPromises();
    expect(view.text()).toContain("Débloqués · 1 / 4");
    expect(view.text()).toContain("Chests opened ≥ 50");
    expect(view.text()).toContain("Débloqué · " + displayTime(asOf, "fr-FR"));
    expect(view.text()).toContain("Progression · 0 / 10");
    expect(view.text()).toContain("Progression · Indisponible");
    expect(view.text()).toContain("Progression · 51 / 50");
    expect(view.get(".achievements__rate").text().replace(/\s/g, "")).toContain("25%");
    expect(view.findAll(".achievements__rate")).toHaveLength(1);
    await view.get("#journal-status").setValue("locked");
    expect(view.findAll(".achievements li")).toHaveLength(3);
    expect(view.text()).toContain("Eagle eye");
    await view.get("#journal-search").setValue("enemies defeated");
    expect(view.findAll(".achievements li")).toHaveLength(1);
    expect(view.text()).toContain("Area master");
    await view.get("#journal-status").setValue("unlocked");
    expect(view.text()).toContain("Aucun résultat");
    await view.get("#journal-search").setValue("");
    expect(view.findAll(".achievements li")).toHaveLength(1);
    expect(view.text()).toContain("Treasure hunter");
    await view.get("#journal-status").setValue("retired");
    expect(view.text()).toContain("Archivist");
    expect(view.text()).toContain("Retiré");
    view.unmount();
  });
});

describe("hero and account achievement journals", () => {
  const allClasses = {
    ...achievement("all_classes_victory", {
      scope: "player",
      statKey: "classes_with_win",
      label: "Maître des trois classes",
      labelEn: "Master of three classes",
      conditionEn: "Win with all three classes.",
      target: 3,
      value: 2,
      classProgress: ["warrior", "mage"],
      unlockRate: 0.000002,
    }),
    conditionFr: "Gagner avec les trois classes.",
  };
  const specialty = achievement("warrior_vanguard", {
    scope: "hero",
    heroClass: "warrior",
    label: "Avant-garde",
    labelEn: "Vanguard",
    conditionEn: "Block 10 attacks.",
    unlockRate: 0.2,
    grantedAt: asOf,
  });

  it("counts 36 common and 8 class rules separately from 40 account rules and keeps the filters independent", async () => {
    const heroItems = [
      ...Array.from({ length: 36 }, (_, index) =>
        achievement("common_" + index, { labelEn: "Common " + index, scope: "hero" }),
      ),
      ...Array.from({ length: 8 }, (_, index) => ({
        ...specialty,
        achievementId: "warrior_" + index,
      })),
    ];
    const accounts = [
      allClasses,
      ...Array.from({ length: 39 }, (_, index) =>
        achievement("player_" + index, {
          labelEn: "Account " + index,
          scope: "player",
          grantedAt: index === 0 ? asOf : null,
        }),
      ),
    ];
    get.mockResolvedValueOnce(heroes).mockResolvedValueOnce({ items: heroItems, asOf });
    getAccount.mockResolvedValueOnce({ items: accounts, asOf });
    const view = mount(LeaderboardHud);
    await view.get(achievementsButton).trigger("click");
    await flushPromises();
    expect(getAccount).toHaveBeenCalledExactlyOnceWith(accountPath, {
      cache: "no-store",
      signal: expect.any(AbortSignal),
    });
    expect(view.get(heroButton).text()).toContain("8 / 44");
    expect(view.get(accountButton).text()).toContain("1 / 40");
    expect(view.findAll(".achievements li")).toHaveLength(44);
    expect(view.findAll(".achievements__specialty")).toHaveLength(8);
    expect(view.get(".achievements__specialty").text()).toBe("Warrior");
    expect(view.get(".rarest").text()).toContain("Vanguard");
    expect(view.text()).toContain("20% of heroes have unlocked this");
    await view.get("#journal-status").setValue("unlocked");
    await view.get("#journal-search").setValue("warrior");
    await view.get("#journal-order").setValue("rarity");
    expect(view.findAll(".achievements li")).toHaveLength(8);
    expect(view.text()).toContain("Block 10 attacks.");
    expect(view.text()).not.toContain("≥");

    await view.get(accountButton).trigger("click");
    expect(view.find("#journal-hero").exists()).toBe(false);
    expect(view.get<HTMLInputElement>("#journal-search").element.value).toBe("");
    expect(view.get<HTMLSelectElement>("#journal-order").element.value).toBe("default");
    expect(view.findAll(".achievements li")).toHaveLength(40);
    expect(view.find(".rarest").exists()).toBe(false);
    expect(view.text()).toContain("< 0.01% of accounts have unlocked this");
    await view.get("#journal-search").setValue("win with all");
    await view.get("#journal-status").setValue("locked");
    expect(view.findAll(".achievements li")).toHaveLength(1);
    expect(view.get(".achievements h3").text()).toBe("Master of three classes");
    expect(view.get(".achievements__classes").text()).toContain("Shaman · Remaining");
    expect(
      view.findAll(".achievements__classes .completed").map((row) => row.text()),
    ).toEqual(["Warrior · Achieved", "Mage · Achieved"]);
    expect(view.get(heroButton).text()).toContain("8 / 44");
    expect(view.get(accountButton).text()).toContain("1 / 40");
    await view.get(heroButton).trigger("click");
    expect(view.get<HTMLInputElement>("#journal-search").element.value).toBe("warrior");
    expect(view.get<HTMLSelectElement>("#journal-status").element.value).toBe(
      "unlocked",
    );
    expect(view.get<HTMLSelectElement>("#journal-order").element.value).toBe("rarity");
    expect(view.findAll(".achievements li")).toHaveLength(8);
    get.mockResolvedValueOnce({ items: [achievement("level")], asOf });
    await view.get("#journal-hero").setValue("0");
    await flushPromises();
    expect(view.text()).toContain("On the rise");
    expect(view.get(heroButton).text()).toContain("0 / 1");
    await view.get(accountButton).trigger("click");
    expect(view.get<HTMLInputElement>("#journal-search").element.value).toBe(
      "win with all",
    );
    expect(view.findAll(".achievements li")).toHaveLength(1);
    expect(getAccount).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it("shows all class steps on an account with no heroes, including an empty progress list and no measurement", async () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("fr-FR");
    get.mockResolvedValueOnce([]);
    getAccount.mockResolvedValueOnce({
      items: [{ ...allClasses, classProgress: [], value: null, complete: false }],
      asOf,
    });
    const view = mount(LeaderboardHud);
    await view.get(achievementsButton).trigger("click");
    await flushPromises();
    expect(view.get(accountButton).attributes("aria-pressed")).toBe("true");
    expect(view.get(heroButton).attributes("disabled")).toBeDefined();
    expect(view.get(".achievements h3").text()).toBe("Master of three classes");
    expect(view.text()).not.toContain("Maître des trois classes");
    expect(view.text()).toContain("Win with all three classes.");
    expect(view.text()).not.toContain("Gagner avec les trois classes.");
    expect(view.text()).not.toContain("≥");
    expect(view.text()).toContain("Progression · Indisponible");
    expect(
      view.findAll(".achievements__classes span").map((item) => item.text()),
    ).toEqual(["Guerrier · À valider", "Mage · À valider", "Chaman · À valider"]);
    expect(view.get(".achievements__rate").text().replace(/\s/g, "")).toContain(
      "<0,01%descomptes",
    );
    expect(get).toHaveBeenCalledTimes(2);
    await view.get(statsButton).trigger("click");
    expect(view.text()).toContain("Créez un héros");
    expect(view.find(".achievements").exists()).toBe(false);
    view.unmount();
  });

  it("keeps the account usable while the roster is pending and after the roster fails", async () => {
    const roster = Promise.withResolvers<never>();
    get.mockReturnValueOnce(roster.promise);
    getAccount.mockResolvedValueOnce({ items: [allClasses], asOf });
    const view = mount(LeaderboardHud);
    await view.get(achievementsButton).trigger("click");
    await flushPromises();
    expect(view.text()).toContain("Loading your heroes");
    await view.get(accountButton).trigger("click");
    expect(view.text()).toContain("Master of three classes");
    roster.reject(new Error("confidential"));
    await flushPromises();
    expect(view.find('[role="alert"]').exists()).toBe(false);
    expect(view.text()).toContain("Master of three classes");
    await view.get(heroButton).trigger("click");
    expect(view.get('[role="alert"]').text()).toContain("Could not load your heroes");
    expect(view.text()).not.toContain("confidential");
    expect(view.find(".achievements").exists()).toBe(false);
    view.unmount();
  });

  it("rejects cross-scope responses, refreshes the selected publication only and aborts both requests on exit", async () => {
    get
      .mockResolvedValueOnce(heroes)
      .mockResolvedValueOnce({ items: [allClasses], asOf });
    getAccount.mockResolvedValueOnce({ items: [specialty], asOf });
    const view = mount(LeaderboardHud);
    await view.get(achievementsButton).trigger("click");
    await flushPromises();
    expect(view.get('[role="alert"]').text()).toContain("Could not load this page");
    expect(view.text()).not.toContain(allClasses.labelEn!);
    const pendingHero = Promise.withResolvers<AchievementsPage>();
    get.mockReturnValueOnce(pendingHero.promise);
    await view.get('[role="alert"] button').trigger("click");
    const heroSignal = get.mock.lastCall?.[1].signal;
    await view.get(accountButton).trigger("click");
    expect(view.text()).not.toContain("Vanguard");
    getAccount.mockResolvedValueOnce({ items: [allClasses], asOf });
    await view.get('[role="alert"] button').trigger("click");
    await flushPromises();
    expect(view.text()).toContain("Master of three classes");
    const pendingPlayer = Promise.withResolvers<AchievementsPage>();
    getAccount.mockReturnValueOnce(pendingPlayer.promise);
    await view.get(".journal__publication button").trigger("click");
    const playerSignal = getAccount.mock.lastCall?.[1].signal;
    expect(heroSignal.aborted).toBe(false);
    expect(view.text()).not.toContain("Master of three classes");
    get.mockResolvedValueOnce(statistics());
    await view.get(statsButton).trigger("click");
    expect(heroSignal.aborted).toBe(true);
    expect(playerSignal.aborted).toBe(true);
    pendingPlayer.resolve({ items: [allClasses], asOf });
    pendingHero.resolve({ items: [specialty], asOf });
    await flushPromises();
    expect(view.text()).toContain("19 / 312");
    expect(view.find(".scopes").exists()).toBe(false);
    expect(view.text()).not.toContain("Master of three classes");
    expect(view.text()).not.toContain("Vanguard");
    view.unmount();
  });

  it("sorts by published rates, does not round to false extremes and ignores retired grants in both summaries", async () => {
    const items = [
      achievement("max", { labelEn: "Everyone", grantedAt: asOf, unlockRate: 1 }),
      achievement("absent", { labelEn: "Unknown", grantedAt: asOf, unlockRate: null }),
      achievement("retired", {
        labelEn: "Retired rule",
        retired: true,
        grantedAt: asOf,
        unlockRate: 0,
      }),
      achievement("common", {
        labelEn: "Almost everyone",
        grantedAt: asOf,
        unlockRate: 0.999999,
      }),
      achievement("invalid", { labelEn: "Bad rate", unlockRate: 1.5 }),
      achievement("level", {
        labelEn: "Published title",
        grantedAt: asOf,
        unlockRate: 0.01,
        conditionEn: "Reach level 10.",
      }),
      achievement("new", { labelEn: "Nobody", unlockRate: 0 }),
    ];
    get.mockResolvedValueOnce(heroes).mockResolvedValueOnce({ items, asOf });
    getAccount.mockResolvedValueOnce({
      items: [
        { ...allClasses, grantedAt: asOf, unlockRate: 0.1 },
        {
          ...allClasses,
          achievementId: "old",
          grantedAt: asOf,
          retired: true,
          unlockRate: 0.001,
        },
      ],
      asOf,
    });
    const view = mount(LeaderboardHud);
    await view.get(achievementsButton).trigger("click");
    await flushPromises();
    expect(view.get(heroButton).text()).toContain("4 / 6");
    expect(view.get(accountButton).text()).toContain("1 / 1");
    expect(view.get(".rarest").text()).toContain("Published title · 1%");
    expect(view.text()).toContain("Reach level 10.");
    expect(view.text()).not.toContain("On the rise");
    await view.get("#journal-order").setValue("rarity");
    expect(view.findAll(".achievements h3").map((title) => title.text())).toEqual([
      "Nobody",
      "Published title",
      "Almost everyone",
      "Everyone",
      "Unknown",
      "Retired rule",
      "Bad rate",
    ]);
    expect(
      view.findAll(".achievements__rate").map((rate) => rate.text().split(" of ")[0]),
    ).toEqual(["0%", "1%", "> 99.99%", "100%"]);
    await view.get(accountButton).trigger("click");
    expect(view.get(".rarest").text()).toContain("Master of three classes · 10%");
    view.unmount();
  });
});

describe("exact statistic values", () => {
  it("handles all six units, PostgreSQL dates, numeric precision, zero and malformed values", () => {
    const format = statisticFormatter("en-GB");
    expect(format("number", "12345678901234567890123.125")).toBe(
      "12,345,678,901,234,567,890,123.125",
    );
    expect(format("gold", "-9876543210123456789.25")).toBe(
      "-9,876,543,210,123,456,789.25 gold",
    );
    expect(format("ratio", "0.125")).toBe("12.5%");
    expect(format("ratio", "0.0000001")).toBe("0.00001%");
    expect(format("ratio", "1e-07")).toBe("0.00001%");
    expect(format("seconds", "8e-6")).toBe("0.000008 s");
    expect(format("seconds", "3661.025")).toBe("1 h 1 min 1.025 s");
    expect(format("seconds", "61")).toBe("1 min 1 s");
    expect(format("seconds", "0")).toBe("0 s");
    expect(format("text", "Nightfall")).toBe("Nightfall");
    expect(format("date", "2026-03-26 14:00:00+00")).toBe(displayTime(asOf, "en-GB"));
    expect(format("date", "2026-03-26 14:00:00")).toBe(displayTime(asOf, "en-GB"));
    expect(format("date", "2026-03-26")).toBe("26 Mar 2026");
    expect(format("number", "")).toBe("—");
    expect(format("number", "invalid")).toBe("—");
    expect(format("date", "invalid")).toBe("—");
  });
});

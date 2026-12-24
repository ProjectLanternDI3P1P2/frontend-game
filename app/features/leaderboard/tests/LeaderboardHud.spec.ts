import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LeaderboardHud from "../components/LeaderboardHud.vue";
import type { RankingPage } from "../api/leaderboardApi";
import { GatewayError } from "~/shared/utils/gateway";
import { leaderboardPath, metric } from "../ranking";

const get = vi.hoisted(() => vi.fn());
vi.mock("~/shared/composables/useGateway", () => ({ useGateway: () => ({ get }) }));

const hero = {
  heroId: "private-id",
  heroName: "Ash",
  playerName: "Oak",
  heroClass: "mage",
  level: 4,
  totalXp: 500,
  score: 730,
  runs: 2,
  winRate: 0.5,
  lastActivityAt: null,
  rank: 2,
  sortValue: 3,
};
const page: RankingPage = {
  page: 1,
  pageSize: 50,
  totalCount: 85,
  consolidatedAt: "2026-03-26T14:00:00Z",
  catalogue: [
    { key: "score", label: "Score", counted: false, sortable: true },
    { key: "dungeons_completed", label: "Dungeons won", counted: true, sortable: true },
    {
      key: "bosses_killed",
      label: "Bosses",
      counted: true,
      sortable: false,
      covered: false,
    },
  ],
  entries: [hero],
  me: [hero, { ...hero, heroName: "Snow", heroId: "other-id", rank: 85 }],
};

describe("in-game leaderboard", () => {
  beforeEach(() => {
    sessionStorage.clear();
    get.mockReset().mockResolvedValue(page);
  });
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("uses a single authenticated read and identifies owned heroes even beyond the top 50", async () => {
    const view = mount(LeaderboardHud);
    expect(view.get('[role="status"]').text()).toContain("Loading");
    await flushPromises();
    expect(get).toHaveBeenCalledExactlyOnceWith("leaderboard/heroes", {
      query: { page: 1, pageSize: 50, sort: "score", period: "all-time" },
      signal: expect.any(AbortSignal),
      cache: "no-store",
    });
    expect(view.get(".ranking__mine").text()).toContain("Ash (you)");
    expect(view.get("tbody").text()).toContain("Oak");
    expect(view.get("section").text()).toContain("#85 Snow");
    expect(view.get("section").text()).toContain("Score 730");
    expect(view.text()).toContain("Published");
    expect(view.text()).toContain("Live XP");
    expect(view.text()).toContain("Some score components");
    expect(view.html()).not.toContain("private-id");
    expect(sessionStorage.getItem("lantern.ranking.filters")).not.toContain("Ash");
    await view.get("dialog").trigger("cancel");
    expect(view.emitted("close")).toHaveLength(1);
    view.unmount();
  });

  it("uses the current origin when no public site URL is configured", () => {
    expect(leaderboardPath()).toBe("/leaderboard");
    expect(leaderboardPath("/")).toBe("/leaderboard");
    expect(leaderboardPath("https://site.test/path/")).toBe(
      "https://site.test/path/leaderboard",
    );
  });

  it("reloads both sections on changes, remembers only filters and ignores a late request", async () => {
    const view = mount(LeaderboardHud);
    await flushPromises();
    const stale = Promise.withResolvers<RankingPage>();
    get.mockReturnValueOnce(stale.promise);
    await view.get("#ranking-class").setValue("mage");
    expect(view.find("table").exists()).toBe(false);
    expect(view.find("section").exists()).toBe(false);
    get.mockResolvedValueOnce({ ...page, me: [] });
    await view.get("#ranking-sort").setValue("dungeons_completed");
    stale.resolve(page);
    await flushPromises();
    expect(get.mock.calls[1]?.[1].signal.aborted).toBe(true);
    expect(get.mock.lastCall?.[1].query).toMatchObject({
      class: "mage",
      sort: "dungeons_completed",
    });
    expect(view.find("section").exists()).toBe(false);
    expect(view.get("tbody td:last-child").text()).toBe("3");
    expect(view.get("#ranking-sort").text()).not.toContain("Bosses");
    view.unmount();

    const reopened = mount(LeaderboardHud);
    expect(get.mock.lastCall?.[1].query).toMatchObject({
      class: "mage",
      sort: "dungeons_completed",
    });
    await reopened.get("#ranking-class").setValue("");
    expect(get.mock.lastCall?.[1].query).not.toHaveProperty("class");
    reopened.unmount();
    expect(get.mock.lastCall?.[1].signal.aborted).toBe(true);
  });

  it("retries safely and never labels lifetime rows with a narrower period", async () => {
    get.mockRejectedValueOnce(new Error("internal-id"));
    const view = mount(LeaderboardHud);
    await flushPromises();
    expect(view.text()).not.toContain("internal-id");
    await view.get('[role="alert"] button').trigger("click");
    await flushPromises();
    expect(view.get("table").text()).toContain("Ash");
    await view.get("#ranking-period").setValue("week");
    await flushPromises();
    expect(view.text()).not.toContain("Ash");
    get.mockResolvedValueOnce({
      ...page,
      entries: [],
      me: [],
      periodInfo: { kind: "week", complete: false },
    });
    await view.get('[role="alert"] button').trigger("click");
    await flushPromises();
    expect(view.text()).toContain("No heroes");
    expect(view.text()).toContain("Partial period");
    view.unmount();
  });

  it("recovers once from a saved sort rejected by the service", async () => {
    sessionStorage.setItem(
      "lantern.ranking.filters",
      JSON.stringify({ sort: "retired", heroClass: "mage" }),
    );
    get.mockRejectedValueOnce(
      new GatewayError(400, { code: "bad_request", message: "internal" }),
    );
    const view = mount(LeaderboardHud);
    await flushPromises();
    expect(get).toHaveBeenCalledTimes(2);
    expect(get.mock.lastCall?.[1].query).toMatchObject({
      sort: "score",
      class: "mage",
      page: 1,
    });
    expect(view.text()).toContain("The previous sort is unavailable");
    expect(view.text()).not.toContain("internal");
    expect(sessionStorage.getItem("lantern.ranking.filters")).not.toContain("retired");
    view.unmount();
  });

  it("paginates without renumbering, resets for a submitted search and keeps names out of public links", async () => {
    const view = mount(LeaderboardHud, {
      props: { publicSiteUrl: "https://site.test/play" },
    });
    await flushPromises();
    expect(view.get("nav button:first-child").attributes("disabled")).toBeDefined();
    get.mockResolvedValueOnce({ ...page, page: 2, entries: [page.me[1]] });
    await view.get("nav button:last-child").trigger("click");
    await flushPromises();
    expect(get.mock.lastCall?.[1].query.page).toBe(2);
    expect(view.get("tbody").text()).toContain("#85");
    expect(view.get("nav button:last-child").attributes("disabled")).toBeDefined();
    expect(view.get("footer a").attributes("href")).toBe(
      "https://site.test/play/leaderboard?page=2",
    );
    await view.get("#ranking-search").setValue("  Private Name   ");
    await view.get("form").trigger("submit");
    await flushPromises();
    expect(get.mock.lastCall?.[1].query).toMatchObject({
      search: "Private Name",
      page: 1,
    });
    expect(sessionStorage.getItem("lantern.ranking.filters")).not.toContain("Private");
    expect(view.get("footer a").attributes("href")).toBe(
      "https://site.test/play/leaderboard",
    );
    expect(view.get("footer a:last-child").attributes("href")).toBe(
      "https://site.test/play/leaderboard/statistics#achievement-title",
    );
    for (const link of view.findAll("footer a")) {
      expect(link.attributes("target")).toBe("_blank");
      expect(link.attributes("rel")).toContain("noopener");
    }
    await view.get("form button:last-child").trigger("click");
    expect(get.mock.lastCall?.[1].query).not.toHaveProperty("search");
    view.unmount();
  });

  it("refreshes both lists together and returns to a valid page when the result set shrinks", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const view = mount(LeaderboardHud);
    await flushPromises();
    get.mockResolvedValueOnce({ ...page, page: 2, entries: [page.me[1]] });
    await view.get("nav button:last-child").trigger("click");
    await flushPromises();
    get
      .mockResolvedValueOnce({ ...page, page: 2, totalCount: 1, entries: [] })
      .mockResolvedValueOnce({ ...page, page: 1, totalCount: 1, me: [hero] });
    await vi.advanceTimersByTimeAsync(30_000);
    await flushPromises();
    expect(get.mock.calls.map((call) => call[1].query.page)).toEqual([1, 2, 2, 1]);
    expect(view.find("nav").exists()).toBe(false);
    expect(view.get("section").text()).not.toContain("Snow");
    view.unmount();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(get).toHaveBeenCalledTimes(4);
  });

  it("keeps the previous publication on a refresh error, never on a new filter", async () => {
    const view = mount(LeaderboardHud);
    await flushPromises();
    get.mockRejectedValueOnce(new Error("details"));
    await view.get(".ranking__summary button").trigger("click");
    await flushPromises();
    expect(view.get('[role="alert"]').text()).toContain("previous publication");
    expect(view.get("table").text()).toContain("Ash");
    get.mockRejectedValueOnce(new Error("details"));
    await view.get("#ranking-period").setValue("season");
    await flushPromises();
    expect(view.text()).not.toContain("Ash");
    expect(view.text()).not.toContain("details");
    view.unmount();
  });

  it("labels career and period values separately, translates metrics and respects missing values", async () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("fr-CA");
    sessionStorage.setItem(
      "lantern.ranking.filters",
      JSON.stringify({ period: "week", sort: "total-xp" }),
    );
    get.mockResolvedValueOnce({
      ...page,
      periodInfo: {
        kind: "week",
        startAt: "2026-03-23T00:00:00Z",
        endAt: "2026-03-30T00:00:00Z",
        complete: false,
      },
      catalogue: [
        ...page.catalogue,
        { key: "total-xp", label: "Total XP", counted: true, sortable: true },
      ],
      entries: [{ ...hero, rank: null, score: null, level: 0, totalXp: null }],
    });
    const view = mount(LeaderboardHud);
    await flushPromises();
    expect(view.get("thead").text()).toContain("Niveau de carrière");
    expect(view.get("thead").text()).toContain("Score de la période");
    expect(view.get("thead").text()).toContain("XP de la période");
    expect(view.text()).toContain("partiellement couverte");
    expect(view.findAll("tbody td").map((td) => td.text())).toEqual([
      "—",
      "0",
      "—",
      "—",
    ]);
    expect(view.get("footer a").attributes("href")).toContain("period=week");
    view.unmount();
  });

  it("skips background refreshes in a hidden tab and reads again on return", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const view = mount(LeaderboardHud);
    await flushPromises();
    hidden.mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(get).toHaveBeenCalledTimes(1);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));
    await flushPromises();
    expect(get).toHaveBeenCalledTimes(2);
    view.unmount();
    document.dispatchEvent(new Event("visibilitychange"));
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("rejects a default page returned for the requested second page", async () => {
    const view = mount(LeaderboardHud);
    await flushPromises();
    await view.get("nav button:last-child").trigger("click");
    await flushPromises();
    expect(view.get('[role="alert"]').text()).toContain("Could not load");
    expect(view.find("table").exists()).toBe(false);
    get.mockResolvedValueOnce({ ...page, page: 2 });
    await view.get('[role="alert"] button').trigger("click");
    await flushPromises();
    expect(view.get("nav").text()).toContain("Page 2");
    view.unmount();
  });

  it("displays actual zero, absent and undefined ratios separately", () => {
    expect(metric({ ...hero, runs: 0 }, "win-rate", "en-GB")).toBe("—");
    expect(metric({ ...hero, winRate: 0 }, "win-rate", "en-GB")).toBe("0%");
    expect(metric({ ...hero, winRate: null }, "win-rate", "en-GB")).toBe("—");
    expect(metric({ ...hero, totalXp: 0 }, "total-xp", "en-GB")).toBe("0");
    expect(
      metric({ ...hero, lastActivityAt: "invalid" }, "last-activity", "en-GB"),
    ).toBe("—");
    expect(metric({ ...hero, sortValue: null }, "dungeons_completed", "en-GB")).toBe(
      "—",
    );
  });
});

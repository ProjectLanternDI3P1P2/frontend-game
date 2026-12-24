import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LeaderboardHud from "../components/LeaderboardHud.vue";
import type { RankingPage } from "../api/leaderboardApi";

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
  afterEach(() => sessionStorage.clear());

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
});

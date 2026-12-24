import type { RankingEntry, RankingQuery } from "./api/leaderboardApi";

export const periods = [
  { label: "All time", value: "all-time" },
  { label: "This season", value: "season" },
  { label: "This week", value: "week" },
];
export const classes = [
  { label: "All classes", value: "" },
  { label: "Warrior", value: "warrior" },
  { label: "Shaman", value: "shaman" },
  { label: "Mage", value: "mage" },
];

const storageKey = "lantern.ranking.filters";
export function readFilters(): RankingQuery {
  const defaults = { period: "all-time", sort: "score", heroClass: "" };
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    if (periods.some((option) => option.value === saved?.period))
      defaults.period = saved.period;
    if (classes.some((option) => option.value === saved?.heroClass))
      defaults.heroClass = saved.heroClass;
    if (typeof saved?.sort === "string" && /^[a-z0-9_-]{1,64}$/.test(saved.sort))
      defaults.sort = saved.sort;
  } catch {
    // Invalid settings or storage disabled in this browser.
  }
  return defaults;
}

export function saveFilters({ period, sort, heroClass }: RankingQuery) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ period, sort, heroClass }));
  } catch {
    // Saving a preference is optional.
  }
}

export function displayTime(instant: string | null) {
  if (!instant || !Number.isFinite(Date.parse(instant))) return "—";
  return new Date(instant).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function metric(entry: RankingEntry, sort: string) {
  switch (sort) {
    case "total-xp":
      return entry.totalXp.toLocaleString("en-GB");
    case "last-activity":
      return displayTime(entry.lastActivityAt);
    case "win-rate":
      return entry.runs
        ? entry.winRate.toLocaleString("en-GB", {
            style: "percent",
            maximumFractionDigits: 1,
          })
        : "—";
    default:
      return entry.sortValue?.toLocaleString("en-GB") ?? "—";
  }
}

import type {
  RankingEntry,
  RankingFilters,
  RankingPage,
  RankingQuery,
} from "./api/leaderboardApi";
import { messages, type RankingLocale } from "./messages";

export function rankingLabels(locale: RankingLocale, period: string) {
  const t = messages[locale];
  const career = period === "all-time";
  const level = career ? t.level : t.careerLevel;
  const score = career ? t.score : t.periodScore;
  const sorts = new Map([
    ["score", score],
    ["level", level],
    ["total-xp", career ? t.xp : t.periodXp],
    ["last-activity", t.activity],
    ["win-rate", t.winRate],
    ["dungeons_completed", t.wins],
  ]);
  const periods = [
    { label: t.allTime, value: "all-time" },
    { label: t.season, value: "season" },
    { label: t.week, value: "week" },
  ];
  const classes = [
    { label: t.allClasses, value: "" },
    { label: t.warrior, value: "warrior" },
    { label: t.shaman, value: "shaman" },
    { label: t.mage, value: "mage" },
  ];
  return {
    ...t,
    level,
    score,
    periods,
    classes,
    sortLabel: (item: RankingPage["catalogue"][number]) =>
      sorts.get(item.key) ?? item.label,
    classLabel: (value: string) =>
      classes.find((c) => value && c.value === value)?.label ?? (value || "—"),
  };
}

const storageKey = "lantern.ranking.filters";
export function readFilters(): RankingFilters {
  const defaults = { period: "all-time", sort: "score", heroClass: "" };
  const { periods, classes } = rankingLabels("en-GB", defaults.period);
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

export function saveFilters({ period, sort, heroClass }: RankingFilters) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ period, sort, heroClass }));
  } catch {
    // Saving a preference is optional.
  }
}

function publicSiteRoot(publicSiteUrl: string) {
  let end = publicSiteUrl.length;
  while (end > 0 && publicSiteUrl[end - 1] === "/") end--;
  return publicSiteUrl.slice(0, end);
}

export function leaderboardPath(publicSiteUrl = "/") {
  return publicSiteRoot(publicSiteUrl) + "/leaderboard";
}

// Do not put typed names or private identifiers in a public link.
export function siteLinks(publicSiteUrl: string, query: RankingQuery) {
  const root = leaderboardPath(publicSiteUrl);
  const params = new URLSearchParams();
  if (query.sort !== "score") params.set("sort", query.sort);
  if (query.period !== "all-time") params.set("period", query.period);
  if (query.heroClass) params.set("class", query.heroClass);
  if (!query.search && query.page > 1) params.set("page", String(query.page));
  return {
    ranking: params.size ? root + "?" + params.toString() : root,
    achievements: publicSiteRoot(publicSiteUrl) + "/account/achievements",
  };
}

export function displayTime(instant: string | null, locale: RankingLocale) {
  if (!instant || !Number.isFinite(Date.parse(instant))) return "—";
  return new Date(instant).toLocaleString(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function displayNumber(value: number | null | undefined, locale: RankingLocale) {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString(locale)
    : "—";
}

export function metric(entry: RankingEntry, sort: string, locale: RankingLocale) {
  switch (sort) {
    case "total-xp":
      return displayNumber(entry.totalXp, locale);
    case "last-activity":
      return displayTime(entry.lastActivityAt, locale);
    case "win-rate":
      return entry.runs &&
        entry.runs > 0 &&
        entry.winRate !== null &&
        Number.isFinite(entry.winRate) &&
        entry.winRate >= 0 &&
        entry.winRate <= 1
        ? entry.winRate.toLocaleString(locale, {
            style: "percent",
            maximumFractionDigits: 1,
          })
        : "—";
    default:
      return displayNumber(entry.sortValue, locale);
  }
}

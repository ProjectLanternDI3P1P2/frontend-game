import type { HeroAchievement } from "./api/leaderboardApi";
import translations from "./i18n/achievements.json";
import { normalizeSearch } from "./journal";
import type { RankingLocale } from "./messages";

// English titles apply only to immutable v1 definitions. The service supplies
// French titles, thresholds and grants. Several versions can share a metric.
type Translation = { title: string; condition: Record<RankingLocale, string> };
const definitions = new Map<string, Translation>(Object.entries(translations));

export function achievementLabels(item: HeroAchievement, locale: RankingLocale) {
  const title =
    locale === "en-GB" && item.version === 1
      ? definitions.get(item.achievementId)?.title
      : undefined;
  const condition = definitions.get(item.statKey)?.condition[locale];
  return { title: title ?? item.label, condition: condition ?? item.label };
}

export function achievementList(
  items: HeroAchievement[],
  locale: RankingLocale,
  status: string,
  search: string,
) {
  const query = normalizeSearch(search);
  return items
    .filter((item) => {
      if (status === "all") return true;
      if (status === "retired") return item.retired;
      return !item.retired && Boolean(item.grantedAt) === (status === "unlocked");
    })
    .map((item) => ({ ...item, ...achievementLabels(item, locale) }))
    .filter(({ title, condition }) =>
      normalizeSearch(`${title} ${condition}`).includes(query),
    );
}

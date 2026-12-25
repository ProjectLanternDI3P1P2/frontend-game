import type { HeroAchievement } from "./api/leaderboardApi";
import translations from "./i18n/achievements.json";
import { normalizeSearch } from "./journal";
import { messages, type RankingLocale } from "./messages";
import { displayNumber } from "./ranking";

// Older hero publications carry a French title and a separate numeric target.
// The bilingual conditions on newer grants already contain the complete rule.
type Translation = { title: string; condition: Record<RankingLocale, string> };
const definitions = new Map<string, Translation>(Object.entries(translations));

export function achievementLabels(item: HeroAchievement, locale: RankingLocale) {
  const title =
    locale === "en-GB"
      ? item.labelEn?.trim() ||
        (item.version === 1 && definitions.get(item.achievementId)?.title) ||
        item.label
      : item.label;
  const published = locale === "en-GB" ? item.conditionEn : item.conditionFr;
  const legacy = definitions.get(item.statKey)?.condition[locale] ?? title;
  const condition =
    published?.trim() || `${legacy} ≥ ${displayNumber(item.target, locale)}`;
  return { title, condition };
}

function publishedRate(item: HeroAchievement) {
  const rate = item.unlockRate;
  return !item.retired && rate != null && rate >= 0 && rate <= 1 ? rate : null;
}

export function formatRate(item: HeroAchievement, locale: RankingLocale) {
  const rate = publishedRate(item);
  if (rate == null) return;
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 2,
  });
  if (rate > 0 && rate < 0.0001) return "< " + percent.format(0.0001);
  if (rate < 1 && rate > 0.9999) return "> " + percent.format(0.9999);
  return percent.format(rate);
}

function byRarity(left: HeroAchievement, right: HeroAchievement) {
  const first = publishedRate(left);
  const second = publishedRate(right);
  if (first === second) return 0;
  if (first === null) return 1;
  if (second === null) return -1;
  return first - second;
}

export function achievementSummary(items: HeroAchievement[]) {
  const active = items.filter((item) => !item.retired);
  const granted = active.filter((item) => item.grantedAt);
  const rarest = granted
    .filter((item) => publishedRate(item) !== null)
    .sort(byRarity)[0];
  return { total: active.length, unlocked: granted.length, rarest };
}

export interface AchievementFilters {
  status: string;
  search: string;
  order: string;
}

export function achievementList(
  items: HeroAchievement[],
  locale: RankingLocale,
  filters: AchievementFilters,
) {
  const query = normalizeSearch(filters.search);
  const filtered = items
    .filter((item) => {
      if (filters.status === "all") return true;
      if (filters.status === "retired") return item.retired;
      return (
        !item.retired && Boolean(item.grantedAt) === (filters.status === "unlocked")
      );
    })
    .map((item) => ({ ...item, ...achievementLabels(item, locale) }))
    .filter(({ title, condition, heroClass }) => {
      const specialty = heroClass ? messages[locale][heroClass] : "";
      return normalizeSearch(`${title} ${condition} ${specialty}`).includes(query);
    });
  if (filters.order === "rarity") filtered.sort(byRarity);
  return filtered;
}

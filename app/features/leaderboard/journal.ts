import type { HeroStatistic } from "./api/leaderboardApi";
import type { RankingLocale } from "./messages";
import { displayTime } from "./ranking";

export function normalizeSearch(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("œ", "oe")
    .trim();
}

export function families(items: HeroStatistic[]) {
  const groups = new Map<number, { name: string; count: number }>();
  for (const { category, family } of items) {
    const group = groups.get(category);
    if (group) group.count++;
    else groups.set(category, { name: family, count: 1 });
  }
  return Array.from(groups, ([id, { name, count }]) => ({
    value: String(id),
    label: `${name} · ${count}`,
  }));
}

export function matchingStatistics(
  items: HeroStatistic[],
  category: number,
  search: string,
) {
  const query = normalizeSearch(search);
  return items.filter((item) =>
    query
      ? normalizeSearch(`${item.label} ${item.family} ${item.key}`).includes(query)
      : item.category === category,
  );
}

// Intl accepts decimal strings. Going through Number first loses significant
// digits for large counters and wallet balances.
export function statisticFormatter(locale: RankingLocale) {
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 20 });
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumSignificantDigits: 5,
  });
  const gold = locale === "fr-FR" ? "or" : "gold";
  return (unit: HeroStatistic["unit"], value: string) => {
    if (!value?.trim()) return "—";
    if (unit === "text") return value;
    if (unit === "date") {
      // PostgreSQL may send a UTC offset such as +00, without minutes.
      if (/^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))) {
        return new Date(value).toLocaleDateString(locale, {
          dateStyle: "medium",
          timeZone: "UTC",
        });
      }
      const iso = value.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00");
      return displayTime(/(?:z|[+-]\d\d:\d\d)$/i.test(iso) ? iso : iso + "Z", locale);
    }
    // PostgreSQL can serialize very small floating-point rates with an exponent.
    if (!/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value)) return "—";
    const amount = value as `${number}`;
    if (unit === "ratio") return percent.format(amount);
    if (unit === "gold") return `${decimal.format(amount)} ${gold}`;
    if (unit !== "seconds") return decimal.format(amount);
    if (/e/i.test(value)) return `${decimal.format(amount)} s`;

    const [whole, fraction] = value.split(".");
    const seconds = BigInt(whole!);
    if (seconds < 60n) return `${decimal.format(amount)} s`;
    const hours = seconds / 3600n;
    const minutes = (seconds / 60n) % 60n;
    const rest = `${seconds % 60n}.${fraction ?? 0}` as `${number}`;
    return `${hours ? decimal.format(hours) + " h " : ""}${minutes} min ${decimal.format(rest)} s`;
  };
}

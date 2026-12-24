import { useGateway } from "~/shared/composables/useGateway";
import type { RankingLocale } from "../messages";

export interface HeroStatistic {
  number: number;
  key: string;
  label: string;
  category: number;
  family: string;
  scope: "hero" | "account" | "wallet";
  unit: "number" | "ratio" | "seconds" | "date" | "text" | "gold";
  status: "available" | "partial" | "unavailable" | "notRequested";
  values: { label: string | null; value: string }[];
}

export interface StatisticsPage {
  heroId: string;
  asOf: string | null;
  category: number;
  items: HeroStatistic[];
}

export interface HeroAchievement {
  achievementId: string;
  version: number;
  label: string;
  statKey: string;
  target: number;
  value: number | null;
  complete: boolean;
  grantedAt: string | null;
  retired: boolean;
  unlockRate: number | null;
}

export interface AchievementsPage {
  asOf: string | null;
  items: HeroAchievement[];
}

function ownHero(heroId: string) {
  return `leaderboard/players/me/heroes/${encodeURIComponent(heroId)}`;
}

export interface RankingFilters {
  period: string;
  sort: string;
  heroClass: string;
}

export interface RankingQuery extends RankingFilters {
  page: number;
  search: string;
}

export interface RankingEntry {
  heroId: string;
  heroName: string;
  heroClass: string;
  playerName: string | null;
  rank: number | null;
  score: number | null;
  level: number | null;
  totalXp: number | null;
  winRate: number | null;
  runs: number | null;
  lastActivityAt: string | null;
  sortValue?: number | null;
}

export interface RankingPage {
  consolidatedAt: string | null;
  page: number;
  pageSize: number;
  totalCount: number;
  periodInfo?: {
    kind: string;
    startAt: string | null;
    endAt: string | null;
    complete: boolean;
  };
  catalogue: {
    key: string;
    label: string;
    sortable: boolean;
    counted: boolean;
    covered?: boolean;
  }[];
  entries: RankingEntry[];
  me: RankingEntry[];
}

export function useLeaderboardApi() {
  const gateway = useGateway();
  return {
    async getStatistics(
      heroId: string,
      category: number,
      locale: RankingLocale,
      signal: AbortSignal,
    ) {
      const page = await gateway.get<StatisticsPage>(
        `${ownHero(heroId)}/statistics/explorer`,
        {
          query: { category, locale: locale === "fr-FR" ? "fr" : "en" },
          cache: "no-store",
          signal,
        },
      );
      if (
        page.heroId.toLowerCase() !== heroId.toLowerCase() ||
        page.category !== category
      ) {
        throw new Error("Unexpected statistics publication");
      }
      return page;
    },
    getAchievements(heroId: string, signal: AbortSignal) {
      return gateway.get<AchievementsPage>(`${ownHero(heroId)}/achievements`, {
        cache: "no-store",
        signal,
      });
    },
    getPage(
      { period, sort, heroClass, page, search }: RankingQuery,
      signal: AbortSignal,
    ) {
      return gateway.get<RankingPage>("leaderboard/heroes", {
        query: {
          period,
          sort,
          page,
          ...(search ? { search } : {}),
          pageSize: 50,
          ...(heroClass ? { class: heroClass } : {}),
        },
        cache: "no-store",
        signal,
      });
    },
  };
}

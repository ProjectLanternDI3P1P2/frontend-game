import { useGateway } from "~/shared/composables/useGateway";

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

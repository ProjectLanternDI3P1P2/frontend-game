import { useGateway } from "~/shared/composables/useGateway";

export interface RankingQuery {
  period: string;
  sort: string;
  heroClass: string;
}

export interface RankingEntry {
  heroId: string;
  heroName: string;
  heroClass: string;
  playerName: string | null;
  rank: number;
  score: number;
  level: number;
  totalXp: number;
  winRate: number;
  runs: number;
  lastActivityAt: string | null;
  sortValue?: number | null;
}

export interface RankingPage {
  consolidatedAt: string | null;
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
    getPage({ period, sort, heroClass }: RankingQuery, signal: AbortSignal) {
      return gateway.get<RankingPage>("leaderboard/heroes", {
        query: {
          period,
          sort,
          page: 1,
          pageSize: 50,
          ...(heroClass ? { class: heroClass } : {}),
        },
        cache: "no-store",
        signal,
      });
    },
  };
}

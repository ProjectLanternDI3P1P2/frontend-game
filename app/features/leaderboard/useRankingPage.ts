import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  shallowRef,
  watch,
} from "vue";
import { GatewayError } from "~/shared/utils/gateway";
import {
  useLeaderboardApi,
  type RankingPage,
  type RankingQuery,
} from "./api/leaderboardApi";
import { readFilters, saveFilters } from "./ranking";

const refreshMs = 30_000;

function pageCount(data?: RankingPage) {
  if (!data?.pageSize || !data.totalCount) return 1;
  return Math.max(1, Math.ceil(data.totalCount / data.pageSize));
}

export function useRankingPage(visible: () => boolean) {
  const api = useLeaderboardApi();
  const query = reactive<RankingQuery>({ ...readFilters(), page: 1, search: "" });
  const page = shallowRef<RankingPage>();
  const catalogue = shallowRef<RankingPage["catalogue"]>([]);
  const failed = ref(false);
  const busy = ref(true);
  const reset = ref(false);
  const pages = computed(() => pageCount(page.value));
  let request: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function resetSort() {
    reset.value = true;
    query.sort = "score";
    saveFilters(query);
  }

  function applyPage(params: RankingQuery, response: RankingPage) {
    // Do not label a server's default page or lifetime results as the requested slice.
    if (
      (response.periodInfo?.kind ?? "all-time") !== params.period ||
      (response.page ?? 1) !== params.page
    ) {
      failed.value = true;
      return;
    }
    catalogue.value = response.catalogue;
    if (
      params.sort !== "score" &&
      !response.catalogue.some((item) => item.key === params.sort && item.sortable)
    ) {
      resetSort();
      return;
    }
    // A newer publication may have removed the last page.
    const last = pageCount(response);
    if (params.page > last) {
      query.page = last;
      return;
    }
    page.value = response;
    saveFilters(params);
  }

  async function load(refresh = false) {
    clearTimeout(timer);
    request?.abort();
    if (!visible()) return;
    request = new AbortController();
    const { signal } = request;
    const params = { ...query };
    busy.value = true;
    failed.value = false;
    if (!refresh) page.value = undefined;
    if (params.sort !== "score") reset.value = false;
    try {
      const response = await api.getPage(params, signal);
      if (signal.aborted) return;
      applyPage(params, response);
    } catch (error) {
      if (signal.aborted) return;
      if (
        params.sort !== "score" &&
        error instanceof GatewayError &&
        [400, 422].includes(error.status)
      ) {
        resetSort();
        return;
      }
      failed.value = true;
    } finally {
      if (!signal.aborted) {
        busy.value = false;
        if (page.value && !document.hidden)
          timer = setTimeout(() => void load(true), refreshMs);
      }
    }
  }

  function visibilityChanged() {
    clearTimeout(timer);
    if (!document.hidden && !busy.value) void load(true);
  }

  watch(
    () => [query.period, query.heroClass, query.sort, query.search],
    () => {
      query.page = 1;
    },
    { flush: "sync" },
  );
  watch(query, () => void load());
  watch(visible, () => void load(true));
  onMounted(() => {
    document.addEventListener("visibilitychange", visibilityChanged);
    void load();
  });
  onBeforeUnmount(() => {
    clearTimeout(timer);
    request?.abort();
    document.removeEventListener("visibilitychange", visibilityChanged);
  });
  return {
    query,
    page,
    pages,
    catalogue,
    failed,
    busy,
    reset,
    refresh: () => load(true),
  };
}

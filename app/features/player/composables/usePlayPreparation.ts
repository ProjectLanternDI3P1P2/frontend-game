import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { formatSeed, missingSeedCharacters, seedError } from "~/features/dungeon/seed";
import { createIdempotencyKey } from "~/shared/utils/idempotency";
import { usePlayerApi } from "../api/playerApi";
import { PlayerHubClient, playerHubUrl } from "../api/playerHub";
import type { GameSessionState, HeroSummary } from "../types";
import { findSelectedHeroId } from "../utils/selectedHero";
import { useActiveSessionResume } from "./useActiveSessionResume";
import { lobbyPath } from "./useHeroDeletion";
import { useQuickRun } from "./useQuickRun";

export type PlayMode = "solo" | "create" | "join" | "replay";

export function sessionAction(state: GameSessionState) {
  if (state === "Lobby") return "Return to lobby";
  if (state === "Pending") return "View session";
  return "Resume run";
}

/** Keeps the departure commands consistent across the screens that prepare a game. */
export function usePlayPreparation() {
  const route = useRoute();
  const router = useRouter();
  const config = useRuntimeConfig();
  const playerId = ref("me");
  const heroes = ref<HeroSummary[]>([]);
  const selectedId = ref<string | null>(null);
  const loading = ref(true);
  const loadError = ref("");
  const error = ref("");
  const pendingMode = ref<PlayMode | null>(null);
  const inviteCode = useState("lantern.play.invite", () => "");
  const replaySeed = useState("lantern.play.seed", () => "");
  const replayMode = useState<"solo" | "party">(
    "lantern.play.replay-mode",
    () => "solo",
  );

  onMounted(() => {
    watch(
      () => route.query.seed,
      (seed) => {
        if (typeof seed !== "string") return;
        replaySeed.value = formatSeed(seed);
        // A shared code initializes the draft once. Returning in history restores the edit.
        const query = { ...route.query, seed: undefined, mode: "replay" };
        void router.replace({ path: route.path, query });
      },
      { immediate: true },
    );
  });

  let hub: PlayerHubClient | undefined;
  function playerHub() {
    return (hub ??= new PlayerHubClient(
      playerHubUrl(config.public.apiGatewayUrl),
      () => undefined,
    ));
  }

  const { activeSessionId, resuming, resumeError, capture, clear, resume } =
    useActiveSessionResume(playerId, {
      getSessionSnapshot: (id) => playerHub().getSessionSnapshot(id),
      navigate: (path) => router.push(path),
    });
  const quickRun = useQuickRun(playerId, {
    hub: playerHub,
    navigate: (path) => router.push(path),
    captureConflict: capture,
  });
  const busy = computed(() => pendingMode.value !== null || resuming.value);
  const message = computed(
    () =>
      error.value ||
      quickRun.error.value ||
      (!activeSessionId.value ? resumeError.value : ""),
  );

  async function load() {
    loading.value = true;
    loadError.value = "";
    try {
      heroes.value = await usePlayerApi().listHeroes(playerId.value);
      selectedId.value = findSelectedHeroId(heroes.value);
    } catch (cause) {
      loadError.value =
        cause instanceof Error ? cause.message : "Unable to load heroes.";
    } finally {
      loading.value = false;
    }
  }

  function canDepart(hero: HeroSummary | null | undefined) {
    return Boolean(
      hero && !hero.activeSession && !hero.isEngagedInActiveSession && !busy.value,
    );
  }

  function resetFeedback() {
    error.value = "";
    quickRun.error.value = "";
    clear();
  }

  async function depart(mode: PlayMode, hero: HeroSummary | null | undefined) {
    if (!hero || !canDepart(hero)) return;
    const code = inviteCode.value.trim().toUpperCase();
    const dungeonSeed = mode === "replay" ? replaySeed.value : undefined;
    if (
      mode === "replay" &&
      (!dungeonSeed || seedError(dungeonSeed) || missingSeedCharacters(dungeonSeed))
    )
      return;
    if (mode === "join" && !code) return;
    resetFeedback();
    pendingMode.value = mode;
    try {
      if (hero.id !== selectedId.value) {
        await usePlayerApi().selectHero(playerId.value, hero.id);
        selectedId.value = hero.id;
      }
      if (mode === "solo" || (mode === "replay" && replayMode.value === "solo")) {
        await quickRun.enter(hero, dungeonSeed);
        return;
      }
      const commandId = createIdempotencyKey();
      const session = await (mode === "join"
        ? playerHub().joinLobby({ commandId, heroId: hero.id, inviteCode: code })
        : playerHub().createSoloLobby({ commandId, heroId: hero.id, dungeonSeed }));
      await router.push(lobbyPath(playerId.value, session.sessionId));
    } catch (cause) {
      if (!capture(cause))
        error.value =
          cause instanceof Error ? cause.message : "Unable to open the lobby.";
    } finally {
      pendingMode.value = null;
    }
  }

  onMounted(load);
  onBeforeUnmount(() => void hub?.disconnect());

  return {
    heroes,
    selectedId,
    loading,
    loadError,
    load,
    message,
    pendingMode,
    busy,
    inviteCode,
    replaySeed,
    replayMode,
    depart,
    canDepart,
    resetFeedback,
    activeSessionId,
    resuming,
    resumeError,
    resume,
    clear,
  };
}

import { afterEach, describe, expect, it, vi } from "vitest";
import { useCampNavigation } from "../composables/useCampNavigation";

function setHistory(back: string | null) {
  const router = {
    options: { history: { state: { back } } },
    resolve: (path: string) => ({
      name: path.startsWith("/players/play") ? "players-play" : "other",
    }),
    back: vi.fn(),
    replace: vi.fn(),
  };
  vi.stubGlobal("useRouter", () => router);
  return router;
}

afterEach(() => vi.unstubAllGlobals());

describe("returning to Camp", () => {
  it("goes back to the existing Camp entry with its current view", () => {
    const router = setHistory("/players/play?hero=aldric&tab=inventory&mode=replay");
    useCampNavigation().backToCamp();
    expect(router.back).toHaveBeenCalledOnce();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it.each([null, "/auth"])("opens Camp when the previous entry is %s", (previous) => {
    const router = setHistory(previous);
    useCampNavigation().backToCamp();
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/players/play");
    expect(router.back).not.toHaveBeenCalled();
  });
});

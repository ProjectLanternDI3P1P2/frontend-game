import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearHeroes, useHeroes } from "../composables/useHeroes";

const listHeroes = vi.fn();
const selectHero = vi.fn();
vi.mock("../api/playerApi", () => ({
  usePlayerApi: () => ({ listHeroes, selectHero }),
}));

const hero = (id: string, isSelected = false) => ({ id, name: id, isSelected });
const route = { path: "/home" };
const selected = (view: ReturnType<typeof useHeroes>) =>
  view.heroes.value.find(({ isSelected }) => isSelected)?.id;

function pending() {
  let resolve!: (heroes: unknown[]) => void;
  let reject!: (cause: Error) => void;
  listHeroes.mockReturnValueOnce(
    new Promise((onResolve, onReject) => {
      resolve = onResolve;
      reject = onReject;
    }),
  );
  return { resolve, reject };
}

describe("useHeroes", () => {
  beforeEach(() => {
    vi.stubGlobal("useRoute", () => route);
    route.path = "/home";
    clearHeroes();
    listHeroes.mockResolvedValue([hero("aldric", true), hero("lyra")]);
    selectHero.mockResolvedValue(undefined);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it("shares one request and one list between the views of a page", async () => {
    const header = useHeroes();
    const page = useHeroes();
    await Promise.all([header.load(), page.load()]);

    expect(listHeroes).toHaveBeenCalledOnce();
    expect(header.heroes.value).toBe(page.heroes.value);
  });

  it("reads the list again on another page", async () => {
    const header = useHeroes();
    await header.load();
    route.path = "/players/play";
    await header.load();

    expect(listHeroes).toHaveBeenCalledTimes(2);
  });

  it("shows a selection in every view, and keeps it if the confirmation fails", async () => {
    const header = useHeroes();
    const page = useHeroes();
    await page.load();
    listHeroes.mockRejectedValue(new Error("down"));
    await page.select("lyra");
    await vi.waitFor(() => expect(listHeroes).toHaveBeenCalledTimes(2));

    expect(selected(header)).toBe("lyra");
  });

  it("changes nothing when Player refuses the selection", async () => {
    const view = useHeroes();
    await view.load();
    selectHero.mockRejectedValue(new Error("refused"));

    await expect(view.select("lyra")).rejects.toThrow("refused");
    expect(selected(view)).toBe("aldric");
  });

  it("never lets a late answer replace a newer one", async () => {
    const view = useHeroes();
    const late = pending();
    const first = view.load();
    await view.refresh();
    late.resolve([hero("old", true)]);
    await first;

    expect(selected(view)).toBe("aldric");
  });

  it("keeps the last list when a read fails, and tries again on the next load", async () => {
    const view = useHeroes();
    await view.load();
    listHeroes.mockRejectedValueOnce(new Error("down"));
    await expect(view.refresh()).rejects.toThrow("down");
    expect(view.heroes.value).toHaveLength(2);

    await view.load();
    expect(listHeroes).toHaveBeenCalledTimes(3);
  });

  it("forgets the heroes of a closed session, even those still on their way", async () => {
    const view = useHeroes();
    const late = pending();
    const read = view.load();
    clearHeroes();
    late.resolve([hero("other-player", true)]);
    await read;

    expect(view.heroes.value).toEqual([]);
  });
});

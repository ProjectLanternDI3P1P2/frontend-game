import { flushPromises, mount } from "@vue/test-utils";
import { computed, ref } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UiButton from "~/shared/ui/UiButton.vue";
import UiInput from "~/shared/ui/UiInput.vue";
import { GatewayError } from "~/shared/utils/gateway";
import HeroRenameModal from "../components/HeroRenameModal.vue";

const renameHero = vi.fn();
vi.mock("../api/playerApi", () => ({ usePlayerApi: () => ({ renameHero }) }));

function mountModal() {
  return mount(HeroRenameModal, {
    props: { modelValue: true, playerId: "me", heroId: "lyra", heroName: "Lyra" },
    global: {
      components: { UiButton, UiInput },
      stubs: {
        UiModal: {
          props: ["modelValue"],
          template: '<div v-if="modelValue"><slot /></div>',
        },
        NuxtLink: true,
      },
    },
  });
}

type Modal = ReturnType<typeof mountModal>;
const saveDisabled = (modal: Modal) =>
  modal.get('button[type="submit"]').attributes("disabled") !== undefined;

async function submit(modal: Modal, name: string) {
  await modal.get("input").setValue(name);
  await modal.get("form").trigger("submit");
  await flushPromises();
}

describe("HeroRenameModal", () => {
  beforeEach(() => {
    vi.stubGlobal("computed", computed);
    vi.stubGlobal("ref", ref);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it("saves the trimmed name, then closes", async () => {
    const modal = mountModal();
    expect(modal.get("input").element.value).toBe("Lyra");

    await modal.get("input").setValue(" Maëlle ");
    expect(saveDisabled(modal)).toBe(false);
    await submit(modal, " Maëlle ");

    expect(renameHero).toHaveBeenCalledExactlyOnceWith("me", "lyra", "Maëlle");
    expect(modal.emitted("update:modelValue")).toEqual([[false]]);
    expect(modal.emitted("renamed")).toEqual([["Maëlle"]]);
  });

  it.each(["Lyra", " Lyra ", "", "Al", "L33t"])("does not save %j", async (name) => {
    const modal = mountModal();
    expect(saveDisabled(modal)).toBe(true);

    await submit(modal, name);

    expect(saveDisabled(modal)).toBe(true);
    expect(renameHero).not.toHaveBeenCalled();
  });

  it.each([
    [400, "You already have a hero with this name.", /already have a hero/],
    [422, "Hero name is invalid.", /name is invalid/],
    [0, "The API Gateway is unreachable.", /Please try again/],
  ])("shows a %i under the field and can retry", async (status, message, shown) => {
    renameHero.mockRejectedValueOnce(new GatewayError(status, { code: "X", message }));
    const modal = mountModal();

    await submit(modal, "Brann");

    expect(modal.get("#hero-rename-name-description").text()).toMatch(shown);
    expect(modal.emitted("update:modelValue")).toBeUndefined();
    expect(saveDisabled(modal)).toBe(false);

    await modal.get("form").trigger("submit");
    await flushPromises();
    expect(modal.emitted("renamed")).toEqual([["Brann"]]);
  });

  it("starts again from the current name on each opening", async () => {
    renameHero.mockRejectedValueOnce(
      new GatewayError(400, { code: "X", message: "No" }),
    );
    const modal = mountModal();
    await submit(modal, "Brann");

    await modal.setProps({ modelValue: false });
    await modal.setProps({ modelValue: true });

    expect(modal.get("input").element.value).toBe("Lyra");
    expect(modal.get("input").attributes("aria-invalid")).toBe("false");
  });
});

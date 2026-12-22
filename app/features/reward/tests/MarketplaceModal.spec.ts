import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import UiIconButton from "~/shared/ui/UiIconButton.vue";
import MarketplaceModal from "../components/MarketplaceModal.vue";

const listing = {
  id: "listing-1",
  itemInstanceId: "item-1",
  itemName: "Iron sword",
  category: "Weapon",
  rarity: "Rare",
  quantity: 2,
  price: 125.5,
  sellerId: "12345678-abcd-1234-abcd-123456789012",
};
const listings = [
  listing,
  {
    ...listing,
    id: "listing-2",
    itemName: "Amber ring",
    category: "Jewelry",
    rarity: "Epic",
    price: 20,
  },
];

function mountModal(status: "loading" | "ready" | "error" = "ready") {
  return mount(MarketplaceModal, {
    props: { status, listings: status === "ready" ? listings : [] },
    global: { components: { UiIconButton }, stubs: { teleport: true } },
    attachTo: document.body,
  });
}

afterEach(() => document.body.replaceChildren());

describe("MarketplaceModal", () => {
  it("shows prices, quantities and item details without exposing internal IDs", () => {
    const wrapper = mountModal();
    const row = wrapper.get("li").text();
    for (const value of ["Iron sword", "Weapon", "Rare", "2", "125.5"]) {
      expect(row).toContain(value);
    }
    expect(row).not.toContain(listing.sellerId);
    expect(row).not.toContain(listing.itemInstanceId);
    wrapper.unmount();
  });

  it("filters and sorts locally without changing the order returned by Reward", async () => {
    const wrapper = mountModal();
    for (const term of ["  SWORD ", "weap", "rare"]) {
      await wrapper.get("input").setValue(term);
      expect(wrapper.findAll("li")).toHaveLength(1);
      expect(wrapper.get("li").text()).toContain("Iron sword");
    }
    await wrapper.get("input").setValue("boots");
    expect(wrapper.get('[aria-live="polite"]').text()).toContain(
      "No matching listings",
    );
    await wrapper.get("input").setValue("");
    await wrapper.get("select").setValue("asc");
    expect(wrapper.get("h3").text()).toBe("Amber ring");
    await wrapper.get("select").setValue("desc");
    expect(wrapper.get("h3").text()).toBe("Iron sword");
    expect(listings[0]).toBe(listing);
    expect(wrapper.emitted("refresh")).toBeUndefined();
    wrapper.unmount();
  });

  it("distinguishes loading, empty and failure states and supports retry", async () => {
    const wrapper = mountModal("loading");
    expect(wrapper.get('[aria-live="polite"]').text()).toContain("Loading");
    expect(wrapper.get("footer button").attributes("disabled")).toBeDefined();
    await wrapper.setProps({ status: "ready" });
    expect(wrapper.get('[aria-live="polite"]').text()).toContain("No active listings");
    await wrapper.setProps({ status: "error" });
    expect(wrapper.get('[role="alert"]').text()).toContain("could not be loaded");
    await wrapper.get("footer button").trigger("click");
    expect(wrapper.emitted("refresh")).toHaveLength(1);
    wrapper.unmount();
  });

  it("keeps keyboard focus in the dialog and lets Escape close it", async () => {
    const wrapper = mountModal();
    const dialog = wrapper.get("dialog");
    expect(document.activeElement).toBe(dialog.element);
    const buttons = dialog.findAll("button");
    const last = buttons[buttons.length - 1]!.element;
    last.focus();
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Tab", cancelable: true }),
    );
    expect(document.activeElement).toBe(buttons[0]!.element);
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, cancelable: true }),
    );
    expect(document.activeElement).toBe(last);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(wrapper.emitted("close")).toHaveLength(1);
    wrapper.unmount();
  });
});

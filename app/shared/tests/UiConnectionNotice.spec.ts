import { mount } from "@vue/test-utils";
import { afterEach, expect, it, vi } from "vitest";
import UiConnectionNotice from "../ui/UiConnectionNotice.vue";

afterEach(() => vi.restoreAllMocks());

it("shows the lost connection and hides it once back online", async () => {
  const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  const wrapper = mount(UiConnectionNotice);
  expect(wrapper.text()).toBe("");

  online.mockReturnValue(false);
  window.dispatchEvent(new Event("offline"));
  await wrapper.vm.$nextTick();
  expect(wrapper.text()).toContain("Connection lost");

  online.mockReturnValue(true);
  window.dispatchEvent(new Event("online"));
  await wrapper.vm.$nextTick();
  expect(wrapper.text()).toBe("");
  wrapper.unmount();
});

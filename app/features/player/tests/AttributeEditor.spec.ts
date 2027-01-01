import { mount, flushPromises } from "@vue/test-utils";
import { it, expect, vi, beforeEach } from "vitest";
import AttributeEditor from "../components/AttributeEditor.vue";
const allocateAttributes = vi.hoisted(() => vi.fn());
vi.mock("../api/playerApi", () => ({ usePlayerApi: () => ({ allocateAttributes }) }));
const props = {
  heroId: "aldric",
  allocated: { strength: 1, endurance: 0, intelligence: 0, agility: 0 },
  attributes: { strength: 10, endurance: 8, intelligence: 5, agility: 8 },
  budget: 2,
  locked: false,
};
beforeEach(() => {
  allocateAttributes.mockReset();
});
it("sends a complete replacement on Apply and never spends beyond the level budget", async () => {
  const editor = mount(AttributeEditor, { props });
  await editor.get('[aria-label="Add agility"]').trigger("click");
  expect(
    editor.get('[aria-label="Add strength"]').attributes("disabled"),
  ).toBeDefined();
  expect(allocateAttributes).not.toHaveBeenCalled();
  await editor.get("form").trigger("submit");
  await flushPromises();
  expect(allocateAttributes).toHaveBeenCalledWith("aldric", {
    ...props.allocated,
    agility: 1,
  });
  expect(editor.emitted("saved")).toHaveLength(1);
});
it("allows retry after failure and protects the starting attributes on reset", async () => {
  allocateAttributes.mockRejectedValueOnce(new Error("network"));
  const editor = mount(AttributeEditor, { props });
  await editor.get(".points__actions button").trigger("click");
  expect(editor.get("output").text()).toBe("9");
  expect(
    editor.get('[aria-label="Remove strength"]').attributes("disabled"),
  ).toBeDefined();
  await editor.get("form").trigger("submit");
  await flushPromises();
  expect(editor.emitted("saved")).toBeUndefined();
  expect(editor.get('[role="status"]').text()).toContain("Could not confirm");
  await editor.get("form").trigger("submit");
  await flushPromises();
  expect(editor.emitted("saved")).toHaveLength(1);
});
it("keeps the points read-only in a dungeon", () => {
  const editor = mount(AttributeEditor, { props: { ...props, locked: true } });
  expect(editor.find("form").exists()).toBe(false);
  expect(editor.text()).toContain("Return to camp");
});

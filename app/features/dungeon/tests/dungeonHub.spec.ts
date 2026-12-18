import { expect, it, vi } from "vitest";
import { SignalRHubClient } from "~/shared/api/signalRHubClient";
import { DungeonHubClient } from "../api/dungeonHub";

it("sends the drink with the caller's command id, and keeps the code of a refusal", async () => {
  const invoke = vi.spyOn(SignalRHubClient.prototype, "invoke").mockResolvedValue({
    commandId: "command",
    accepted: false,
    error: { code: "refused", message: "Health and mana are already full." },
    snapshot: null,
  });

  await expect(
    new DungeonHubClient("/hubs/dungeons").drinkPotion("run", "potion", "command"),
  ).rejects.toMatchObject({
    code: "refused",
    message: "Health and mana are already full.",
  });
  expect(invoke).toHaveBeenCalledWith("DrinkPotion", {
    commandId: "command",
    dungeonId: "run",
    itemInstanceId: "potion",
  });
});

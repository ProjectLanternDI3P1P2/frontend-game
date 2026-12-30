import { beforeEach, describe, expect, it } from "vitest";
import { signInRoute, takeGameSignInDestination } from "../gameAuthRoutes";

describe("returning from sign-in", () => {
  beforeEach(() => sessionStorage.clear());

  it("keeps the requested page in the tab and consumes it once", () => {
    expect(signInRoute("/players/play?tab=inventory")).toBe("/auth");
    expect(takeGameSignInDestination()).toBe("/players/play?tab=inventory");
    expect(takeGameSignInDestination()).toBe("/players/play");
  });

  it("validates incoming destinations from old links as well", () => {
    expect(takeGameSignInDestination("/players/play?mode=replay")).toBe(
      "/players/play?mode=replay",
    );
    expect(takeGameSignInDestination("//example.com")).toBe("/players/play");
  });
});

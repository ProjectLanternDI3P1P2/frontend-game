import { describe, expect, it } from "vitest";
import {
  isSafeRedirect,
  registrationAuthPath,
  safeRedirectPath,
  wantsRegistration,
} from "../accountCreationRules";

describe("accountCreationRules", () => {
  it.each([
    ["/home", true],
    ["/players/play?lobby=alpha", true],
    ["//evil.test", false],
    ["https://evil.test", false],
    [undefined, false],
  ])("accepts %s as a redirect: %s", (value, expected) => {
    expect(isSafeRedirect(value)).toBe(expected);
  });

  it("falls back to the main page", () => {
    expect(safeRedirectPath(["/home"])).toBe("/home");
    expect(safeRedirectPath("/dungeon/1")).toBe("/dungeon/1");
  });

  it("recognises only the register intent", () => {
    expect(wantsRegistration("register")).toBe(true);
    expect(wantsRegistration("login")).toBe(false);
    expect(wantsRegistration(undefined)).toBe(false);
  });

  it("builds the auth path that reopens the registration form", () => {
    expect(registrationAuthPath()).toBe("/auth?intent=register&redirect=%2Fhome");
    expect(registrationAuthPath("/players/me/heroes")).toBe(
      "/auth?intent=register&redirect=%2Fplayers%2Fme%2Fheroes",
    );
    expect(registrationAuthPath("//evil.test")).toBe(
      "/auth?intent=register&redirect=%2Fhome",
    );
  });
});

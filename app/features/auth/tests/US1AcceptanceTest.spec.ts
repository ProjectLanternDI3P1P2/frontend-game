/**
 * US1 — As a user, I want to be able to create a new account, whether or not I
 * am signed in, and be signed in to it afterwards.
 *
 * The registration form and its validation are served by Keycloak with the
 * Lantern theme (`keycloak/themes/lantern/login/register.ftl`); the full
 * journey against the real Keycloak is `cypress/e2e/US1AcceptanceTest.cy.ts`.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushPromises, mount } from "@vue/test-utils";
import { computed, onMounted } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppShell from "~/components/AppShell.vue";
import AuthPage from "~/pages/auth.vue";
import {
  type AccountCreationKeycloak,
  startAccountCreation,
} from "../accountCreationRules";

const repositoryFile = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8");

const registerTemplate = repositoryFile("keycloak/themes/lantern/login/register.ftl");
const realm = JSON.parse(repositoryFile("keycloak/realm/lantern-realm.json")) as {
  registrationAllowed: boolean;
};

const authenticated = vi.fn(() => false);
const createAccount = vi.fn();
const login = vi.fn();
let query: Record<string, string> = {};

vi.mock("../composables/useAuth", () => ({
  useAuth: () => ({
    isAuthenticated: computed(() => authenticated()),
    user: computed(() => (authenticated() ? { username: "aria" } : null)),
    login,
    logout: vi.fn(),
    register: vi.fn(),
    createAccount,
  }),
}));

const toAbsoluteUrl = (path: string) => `https://lantern.test/game${path}`;

const fakeKeycloak = (signedIn: boolean): AccountCreationKeycloak => ({
  authenticated: signedIn,
  register: vi.fn(async () => {}),
  logout: vi.fn(async () => {}),
});

const stubs = { UiButton: { template: "<button><slot /></button>" } };

describe("US1", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authenticated.mockReturnValue(false);
    query = {};
    vi.stubGlobal("computed", computed);
    vi.stubGlobal("onMounted", onMounted);
    vi.stubGlobal("definePageMeta", () => {});
    vi.stubGlobal("useRoute", () => ({ path: "/auth", fullPath: "/auth", query }));
    vi.stubGlobal("useRuntimeConfig", () => ({ app: { baseURL: "/game/" } }));
  });

  describe("CA1 — the user can reach the registration form", () => {
    it("offers to create an account on the sign-in screen", async () => {
      const wrapper = mount(AuthPage, { global: { stubs } });
      const button = wrapper
        .findAll("button")
        .find((b) => b.text() === "Create an account");

      await button?.trigger("click");

      expect(button).toBeDefined();
      expect(createAccount).toHaveBeenCalledWith("/home");
    });

    it("offers a signed-in player to create another account", async () => {
      authenticated.mockReturnValue(true);
      const wrapper = mount(AppShell, {
        global: {
          stubs: {
            ...stubs,
            UiTopNavigation: { template: "<nav><slot name='actions' /></nav>" },
          },
        },
      });

      await wrapper.get('[data-testid="create-account"]').trigger("click");

      expect(createAccount).toHaveBeenCalledOnce();
    });

    it("hides the extra button from an anonymous visitor, who has the auth page", () => {
      const wrapper = mount(AppShell, {
        global: {
          stubs: {
            ...stubs,
            UiTopNavigation: { template: "<nav><slot name='actions' /></nav>" },
          },
        },
      });

      expect(wrapper.find('[data-testid="create-account"]').exists()).toBe(false);
    });

    it("opens the form straight away when coming back signed out to create an account", async () => {
      query = { intent: "register", redirect: "/players/me/heroes" };

      mount(AuthPage, { global: { stubs } });
      await flushPromises();

      expect(createAccount).toHaveBeenCalledWith("/players/me/heroes");
    });

    it("lets anyone register on the Lantern realm", () => {
      expect(realm.registrationAllowed).toBe(true);
    });
  });

  describe("CA2 — the form has the username and password fields", () => {
    it("renders the username from the user profile and both password fields", () => {
      expect(registerTemplate).toContain("userProfileCommons.userProfileFormFields");
      expect(registerTemplate).toContain("attribute.name == 'username'");
      expect(registerTemplate).toMatch(
        /<input type="password" id="password"[^>]*name="password"/,
      );
      expect(registerTemplate).toMatch(
        /<input type="password" id="password-confirm"[^>]*name="password-confirm"/,
      );
    });
  });

  describe("CA3 — the information is checked and the user is told", () => {
    it("shows a global alert and the error of each invalid field", () => {
      expect(registerTemplate).toContain('role="alert"');
      expect(registerTemplate).toContain("Your account has not been created yet.");
      expect(registerTemplate).toContain("messagesPerField.get('password')");
      expect(registerTemplate).toContain("messagesPerField.get('password-confirm')");
      expect(registerTemplate).toContain('aria-live="polite"');
    });
  });

  describe("CA4 — after registration the user is on the main page, signed in", () => {
    it("asks Keycloak to sign the new account in on the main page", async () => {
      const keycloak = fakeKeycloak(false);

      await startAccountCreation(keycloak, toAbsoluteUrl);

      expect(keycloak.register).toHaveBeenCalledWith({
        redirectUri: "https://lantern.test/game/home",
      });
      expect(keycloak.logout).not.toHaveBeenCalled();
    });

    it("signs the current player out before opening the form for a new account", async () => {
      const keycloak = fakeKeycloak(true);

      await startAccountCreation(keycloak, toAbsoluteUrl);

      expect(keycloak.logout).toHaveBeenCalledWith({
        redirectUri: "https://lantern.test/game/auth?intent=register&redirect=%2Fhome",
      });
      expect(keycloak.register).not.toHaveBeenCalled();
    });

    it("never sends the new account outside the game", async () => {
      const keycloak = fakeKeycloak(false);

      await startAccountCreation(keycloak, toAbsoluteUrl, "//evil.test");

      expect(keycloak.register).toHaveBeenCalledWith({
        redirectUri: "https://lantern.test/game/home",
      });
    });
  });
});

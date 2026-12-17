/**
 * US1 — Create a new account, signed in or not, against the real Keycloak and
 * its Lantern registration form (docs/e2e/identite.md).
 */
const PASSWORD = "e2e-Password-1";

const fillRegistrationForm = (username: string, confirmation: string) => {
  cy.origin(
    Cypress.env("keycloakUrl") as string,
    { args: { username, password: PASSWORD, confirmation } },
    ({ username, password, confirmation }) => {
      cy.get("#kc-register-form").should("be.visible");
      cy.get("#username").clear().type(username);
      cy.get("#email").clear().type(`${username}@e2e.lantern.test`);
      cy.get("#firstName").clear().type("E2E");
      cy.get("#lastName").clear().type("Player");
      cy.get("#password").type(password, { log: false });
      cy.get("#password-confirm").type(confirmation, { log: false });
      cy.get("#kc-register").click();
    },
  );
};

describe("US1", () => {
  it("CA1-CA4 — an anonymous visitor creates an account and lands signed in on the main page", () => {
    const username = `us1-${crypto.randomUUID().slice(0, 8)}`;

    cy.visit("/auth");
    cy.contains("button", "Create an account").click();

    // CA3 — invalid information is refused with a message.
    fillRegistrationForm(username, "not-the-same-password");
    cy.origin(Cypress.env("keycloakUrl") as string, () => {
      cy.get('[role="alert"]').should(
        "contain",
        "Your account has not been created yet",
      );
      cy.get("#input-error-password-confirm").should("be.visible");
    });

    fillRegistrationForm(username, PASSWORD);

    // CA4 — back on the main page, signed in to the new account.
    cy.location("pathname").should("eq", "/game/home");
    cy.contains(".site-shell__identity", username).should("be.visible");
  });

  it("CA1 — a signed-in player opens the registration form for another account", () => {
    cy.login();
    cy.visitSignedIn("/home");
    cy.get('[data-testid="create-account"]').click();

    cy.origin(Cypress.env("keycloakUrl") as string, () => {
      cy.get("#kc-register-form").should("be.visible");
      cy.get("#username").should("have.value", "");
    });
  });
});

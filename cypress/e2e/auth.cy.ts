/** Route protection by `middleware/auth.global.ts`, against the real Keycloak. */
describe("authentication", () => {
  it("NO-US / route protection — sends an anonymous visitor to the sign-in screen", () => {
    cy.visit("/players/me/heroes");
    cy.location("pathname").should("eq", "/game/auth");
    cy.location("search").should("eq", "");
  });

  it("NO-US / route protection — offers to sign in or to create an account", () => {
    cy.visit("/auth");
    cy.contains("button", "Sign in").should("be.enabled");
    cy.contains("button", "Create an account").should("be.enabled");
  });

  it("NO-US / route protection — sends a signed-in player from the sign-in screen to Camp", () => {
    cy.login();
    cy.visitSignedIn("/auth");
    cy.location("pathname").should("eq", "/game/players/play");
    cy.contains("h1", "Your first hero").should("be.visible");
  });
});

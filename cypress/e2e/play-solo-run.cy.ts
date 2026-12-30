/**
 * ADR-FE-012 — Critical path of a solo run, against the real Gateway, PlayerHub and
 * DungeonHub: a fresh player with one selected hero starts a clearly labelled
 * solo run from Play and lands in the dungeon.
 */
describe("solo run", () => {
  it("US-PLAYER-11 / CA3 — starts a solo run directly from Play", () => {
    cy.login();
    cy.createHero({ select: true }).then(({ name }) => {
      cy.visitSignedIn("/players/play");
      cy.contains("h2", name).should("be.visible");
    });

    cy.getByCy("enter-dungeon")
      .should("contain", "Play solo")
      .should("be.enabled")
      .click();
    cy.getByCy("dungeon-view")
      .should("be.visible")
      .and("have.attr", "role", "application")
      .and("have.attr", "aria-label", "Dungeon");
  });
});

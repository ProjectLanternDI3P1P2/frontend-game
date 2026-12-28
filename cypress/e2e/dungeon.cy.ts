/** Replaying a dungeon seed from Play, against the real Player and Dungeon services. */
const SEED = "0KX4-M2T9-QZ7PA";

describe("dungeon seed", () => {
  beforeEach(() => {
    cy.login();
    cy.createHero({ select: true });
  });

  it("NO-US / seed — formats a seed as it is typed", () => {
    cy.visitSignedIn("/players/play");
    cy.contains("button", "Replay a dungeon").click();
    cy.get("#dungeon-seed").type("0kx4m2t9qz7pa").should("have.value", SEED);
    cy.get("#dungeon-seed-description").should("contain", "Ready to replay.");
    cy.getByCy("replay-dungeon").should("be.enabled");
  });

  it("NO-US / seed — reads the letters O and I as digits", () => {
    cy.visitSignedIn("/players/play?mode=replay");
    cy.get("#dungeon-seed").type("oi").should("have.value", "01");
  });

  it("NO-US / seed — prefills the seed of a shared link", () => {
    cy.visitSignedIn("/players/play?seed=0kx4m2t9qz7pa");
    cy.get("#dungeon-seed").should("have.value", SEED);
  });

  it("NO-US / seed — replays a shared seed", () => {
    cy.visitSignedIn(`/players/play?seed=${SEED}`);
    cy.getByCy("replay-dungeon").should("be.enabled").click();
    cy.getByCy("dungeon-view").should("be.visible");
  });
});

/** Play and the lobby, against the real Player service and PlayerHub. */
describe("lobby", () => {
  beforeEach(() => cy.login());

  it("US-PLAYER-11 / CA1 — asks for a hero before creating a lobby", () => {
    cy.visitSignedIn("/players/play");
    cy.contains("h1", "Your first hero").should("be.visible");
    cy.getByCy("create-lobby").should("not.exist");
  });

  it("US-PLAYER-08 / CA3 — selects a hero from the hero picker", () => {
    cy.createHero().then(({ name }) => {
      cy.visitSignedIn("/players/play");
      cy.get(".camp__heroes").contains("button", name).click();
      cy.contains("h2", name).should("be.visible");
    });
    cy.getByCy("create-lobby").should("be.enabled");
  });

  it("keeps the hero workspace mounted while the join dialog is open", () => {
    cy.createHero({ select: true });
    cy.visitSignedIn("/players/play?tab=inventory");
    cy.get(".camp__hero-view").then(($workspace) => {
      cy.get('button[aria-label="Join a lobby"]').click();
      cy.get('dialog[aria-label="Join a lobby"]').should("be.visible");
      cy.focused().should("have.id", "invite-code");
      cy.get(".camp__hero-view").should(($current) => {
        expect($current[0]).to.equal($workspace[0]);
      });
      cy.go("back");
      cy.get('dialog[aria-label="Join a lobby"]').should("not.exist");
      cy.location("search").should("include", "tab=inventory");
      cy.focused().should("have.attr", "aria-label", "Join a lobby");
    });
  });

  it("NO-US / seed — blocks the lobby on a replay seed that cannot exist", () => {
    cy.createHero({ select: true });
    cy.visitSignedIn("/players/play?mode=replay");
    cy.get("#dungeon-seed").type("z");
    cy.get("#dungeon-seed-description").should("contain", "A seed starts with");
    cy.getByCy("replay-dungeon").should("be.disabled");
  });

  it("NO-US / seed — counts the characters a replay seed still lacks", () => {
    cy.createHero({ select: true });
    cy.visitSignedIn("/players/play?mode=replay");
    cy.get("#dungeon-seed").type("0KX4");
    cy.get("#dungeon-seed-description").should("contain", "9 more characters.");
  });

  it("US-PLAYER-11 / CA2 — opens a lobby owned by the selected hero", () => {
    cy.createHero({ select: true }).then(({ name }) => {
      cy.visitSignedIn("/players/play");
      cy.getByCy("create-lobby").should("be.enabled").click();
      cy.contains("h1", `${name}’s game`).should("be.visible");
    });
    cy.contains("h2", "1 / 4 players").should("be.visible");
    cy.contains("Owner").should("be.visible");
  });

  it("closes an empty lobby and frees the hero after the owner confirms", () => {
    cy.createHero({ select: true });
    cy.visitSignedIn("/players/play");
    cy.getByCy("create-lobby").should("be.enabled").click();
    cy.getByCy("start-game").should("be.visible");
    cy.contains("button", "Back to Camp").click();
    cy.get('dialog[aria-label="Close this lobby?"]').within(() => {
      cy.contains("Leaving will close the lobby.").should("be.visible");
      cy.contains("button", "Stay in lobby").click();
    });
    cy.getByCy("start-game").should("be.visible");
    cy.contains("button", "Back to Camp").click();
    cy.get('dialog[aria-label="Close this lobby?"]')
      .contains("button", "Close lobby")
      .click();
    cy.contains("h2", "My heroes").should("be.visible");
    cy.getByCy("create-lobby").should("be.enabled");
    cy.getByCy("dungeon-view").should("not.exist");
  });

  it("returns from a multiplayer replay lobby to the same code form", () => {
    cy.createHero({ select: true });
    cy.visitSignedIn("/players/play?mode=replay&tab=inventory");
    cy.get("#dungeon-seed").type("0KX4-M2T9-QZ7PA");
    cy.contains("label", "Multiplayer").click();
    cy.getByCy("replay-dungeon").click();
    cy.getByCy("start-game").should("be.visible");
    cy.location("search").should("eq", "");
    cy.contains("button", "Back to Camp").click();
    cy.get('dialog[aria-label="Close this lobby?"]')
      .contains("button", "Close lobby")
      .click();
    cy.location("search").should("include", "tab=inventory");
    cy.get("#dungeon-seed").should("have.value", "0KX4-M2T9-QZ7PA");
    cy.get('input[name="replay-mode"][value="party"]').should("be.checked");
  });
});

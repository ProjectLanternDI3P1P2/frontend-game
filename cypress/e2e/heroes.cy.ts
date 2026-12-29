/** The hero roster, creation form and hero sheet, against the real Player service. */
import { heroName } from "../support/heroName";

const preview = () => cy.get('aside[aria-label="Hero preview"]');

describe("heroes", () => {
  beforeEach(() => cy.login());

  it("US-PLAYER-08 / CA1 — shows an empty roster to a new player", () => {
    cy.visitSignedIn("/players/me/heroes");
    cy.contains("h2", "No heroes yet").should("be.visible");
    cy.contains("strong", "0/10").should("be.visible");
  });

  it("NO-US / resilience — explains an outage of the roster and recovers from it", () => {
    let down = true;
    cy.intercept("GET", "**/api/player/v1/me/heroes", (request) => {
      if (down) request.reply({ statusCode: 503, body: {} });
      else request.continue();
    });
    cy.visitSignedIn("/players/me/heroes");
    cy.get('main [role="alert"]')
      .contains("button", "Retry")
      .should("be.visible")
      .then(() => {
        down = false;
      })
      .click();
    cy.contains("h2", "No heroes yet").should("be.visible");
  });

  it("US-PLAYER-07 / CA1 — rejects a hero name that is too short", () => {
    cy.visitSignedIn("/players/me/heroes/new");
    cy.get("#hero-name").type("Al").blur();
    cy.get("#hero-name").should("have.attr", "aria-invalid", "true");
    cy.get("#hero-name-description").should("contain", "Hero name must contain");
  });

  it("US-PLAYER-07 / CA3 — previews the name as it is typed", () => {
    const name = heroName();
    cy.visitSignedIn("/players/me/heroes/new");
    preview().find("h2").should("have.text", "Choose a name");
    cy.get("#hero-name").type(name);
    preview().find("h2").should("have.text", name);
  });

  it("US-PLAYER-07 / CA1 — keeps Confirm disabled until the name is valid", () => {
    cy.visitSignedIn("/players/me/heroes/new");
    // The first class comes preselected: only the name gates the form.
    cy.contains("label", "Chosen").should("be.visible");
    preview().contains("button", "Confirm").should("be.disabled");
    cy.get("#hero-name").type(heroName());
    preview().contains("button", "Confirm").should("be.enabled");
  });

  it("US-PLAYER-07 / CA2 — switches the chosen class", () => {
    cy.visitSignedIn("/players/me/heroes/new");
    cy.contains("label strong", "Mage").click();
    cy.contains("label", "Chosen").should("contain", "Mage");
    preview().should("contain", "Mage");
  });

  it("US-PLAYER-07 / CA3 — creates a hero from the form", () => {
    const name = heroName();
    cy.visitSignedIn("/players/me/heroes/new");
    cy.get("#hero-name").type(name);
    cy.contains("label strong", "Mage").click();
    preview().contains("button", "Confirm").click();
    cy.contains("h1", `${name} has joined your heroes`).should("be.visible");
    cy.contains("1 of 10 heroes").should("be.visible");
  });

  it("US-PLAYER-08 / CA2 — lists a hero in the roster", () => {
    cy.createHero().then(({ name }) => {
      cy.visitSignedIn("/players/me/heroes");
      cy.get(`a[aria-label^="View ${name}'s hero sheet"]`).should("be.visible");
    });
    cy.contains("strong", "1/10").should("be.visible");
  });

  it("US-PLAYER-08 / CA3 — selects a hero from its sheet", () => {
    cy.createHero().then(({ id }) => cy.visitSignedIn(`/players/me/heroes/${id}`));
    cy.get('button[aria-label="Select this hero"]').click();
    cy.get('button[aria-label="Deselect this hero"]').should(
      "contain",
      "Hero selected",
    );
  });

  it("NO-US / shared state — shows on the hero sheet the hero chosen on the home page", () => {
    cy.createHero({ select: true });
    cy.createHero().then(({ name }) => {
      cy.visitSignedIn("/home");
      cy.get('[aria-label="Your heroes"]').contains("button", name).click();
      cy.get('[aria-label="Your heroes"]')
        .contains("button", name)
        .should("contain", "Selected");
      // Not the header: it needs the XP of Leaderboard, which this stack leaves out.
      cy.contains("main a", "Hero sheet").click();
      cy.contains("h1", name).should("be.visible");
      cy.get('button[aria-label="Deselect this hero"]').should("be.visible");
    });
  });

  it("US-PLAYER-10 / CA1 — deletes a hero once its name is typed", () => {
    cy.createHero().then(({ id, name }) => {
      cy.visitSignedIn(`/players/me/heroes/${id}`);
      cy.contains("button", "Delete this hero").click();
      cy.get("dialog").within(() => {
        cy.contains("button", "Delete permanently").should("be.disabled");
        cy.get("#hero-deletion-name").type(name);
        cy.contains("button", "Delete permanently").should("be.enabled").click();
      });
    });
    cy.location("pathname").should("eq", "/game/players/me/heroes");
    cy.contains("h2", "No heroes yet").should("be.visible");
  });
});

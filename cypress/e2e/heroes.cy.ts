/** The hero roster, creation form and hero sheet, against the real Player service. */
import { heroName } from "../support/heroName";

const preview = () => cy.get('aside[aria-label="Hero preview"]');

describe("heroes", () => {
  beforeEach(() => cy.login());

  it("US-PLAYER-08 / CA1 — welcomes a new player and links to hero creation", () => {
    cy.visitSignedIn("/players/me/heroes");
    cy.contains("h1", "Your first hero").should("be.visible");
    cy.get(".camp__roster").should("not.exist");
    cy.get('[aria-label="Hero classes"]').find("li").should("have.length", 3);
    cy.contains("a", "Create a hero").click();
    cy.location("pathname").should("match", /\/players\/me\/heroes\/new$/);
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
    cy.contains("h1", "Your first hero").should("be.visible");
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

  it("keeps the creation page fixed when choosing an option at the bottom", () => {
    cy.viewport(1192, 889);
    cy.visitSignedIn("/players/me/heroes/new");
    cy.get('[aria-label="Hair color Azure"]').then(($swatch) => {
      $swatch.get(0).scrollIntoView({ block: "center" });
    });
    cy.get('[aria-label="Hair color Azure"]')
      .click({ scrollBehavior: false })
      .should("be.checked");
    cy.get("body").should("have.prop", "scrollTop", 0);
    cy.contains("h1", "Create a hero").should("be.visible");
    cy.get('form[aria-label="Hero customization"]').scrollTo("top");
    cy.get("#hero-name").should("be.visible").type("Test Hero");
    preview().find("h2").should("have.text", "Test Hero");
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
      cy.get(".camp__heroes").contains("button", name).should("be.visible");
    });
    cy.contains("small", "1/10").should("be.visible");
  });

  it("keeps the viewed hero and inventory in the Camp workspace", () => {
    cy.createHero({ select: true }).then((selectedHero) => {
      cy.createHero().then((viewedHero) => {
        cy.visitSignedIn("/players/play");
        cy.get(".camp__heroes").contains("button", viewedHero.name).click();
        cy.contains("h2", viewedHero.name).should("be.visible");
        cy.get('nav[aria-label="Hero views"]').contains("a", "Inventory").click();
        cy.location("search").should("include", `hero=${viewedHero.id}`);
        cy.location("search").should("include", "tab=inventory");
        cy.contains("h2", viewedHero.name).should("be.visible");
        cy.get(".camp__heroes").contains("button", selectedHero.name).click();
        cy.contains("h2", selectedHero.name).should("be.visible");
        cy.getByCy("enter-dungeon").should("be.visible");
      });
    });
  });

  it("returns from a cancelled creation to the current Camp view", () => {
    cy.createHero({ select: true }).then(({ id }) => {
      cy.visitSignedIn(`/players/play?hero=${id}&tab=inventory`);
      cy.contains("a", "Create a hero").click();
      cy.location("search").should("eq", "");
      preview().contains("button", "Cancel").click();
      cy.location("search").should("eq", `?hero=${id}&tab=inventory`);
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
    cy.location("pathname").should("eq", "/game/players/play");
    cy.contains("h1", "Your first hero").should("be.visible");
  });
});

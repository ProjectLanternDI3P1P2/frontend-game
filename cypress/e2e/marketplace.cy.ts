/** Read the same active offers as the player, through the real authenticated Reward route. */
describe("Dungeon marketplace", () => {
  it("NO-US / marketplace — browses current listings and returns keyboard control to the same run", () => {
    cy.login();
    cy.createHero({ select: true });
    cy.visitSignedIn("/players/play?seed=0KX4-M2T9-QZ7PA");
    cy.getByCy("create-lobby").should("be.enabled").click();
    cy.getByCy("start-game").should("be.enabled").click();
    cy.getByCy("dungeon-view").should("be.visible");
    cy.contains("button", "Marketplace").should("be.enabled").click();

    const dialog = 'dialog[aria-label="Marketplace"]';
    cy.get(dialog).should("be.visible");
    cy.api<{ itemName: string }[]>("GET", "/api/rewards/v1/marketplace/listings").then(
      ({ body }) => {
        if (!body.length) {
          cy.get(dialog).should("contain", "No active listings");
          return;
        }
        cy.get(dialog).find("li").should("have.length", body.length);
        cy.get(dialog).should("contain", body[0]!.itemName);
        cy.get("#market-search").type("no-such-item-99999");
        cy.get(dialog).should("contain", "No matching listings");
        cy.get("#market-search").clear();
        cy.get(dialog).find("li").should("have.length", body.length);
      },
    );
    cy.contains(dialog + " button", "Back to dungeon").click();
    cy.getByCy("dungeon-view").should("have.focus").trigger("keydown", {
      eventConstructor: "KeyboardEvent",
      code: "KeyB",
      key: "b",
    });
    cy.get(dialog).should("be.visible");
    cy.press(Cypress.Keyboard.Keys.ESC);
    cy.get(dialog).should("not.exist");
    cy.getByCy("dungeon-view").should("have.focus");
  });
});

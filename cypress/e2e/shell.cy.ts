/**
 * ADR-FE-012 — The end-to-end harness, proven on the application shell.
 *
 * The standard public-web journeys belong to the squads that ship the routes.
 * This spec keeps the harness, the Keycloak session and the axe integration
 * wired. `/` is the authenticated home: without a session it redirects to `/auth`.
 */

describe("application shell", () => {
  it("keeps the hero identity fixed while the hero details scroll on a small screen", () => {
    cy.viewport(320, 568);
    cy.login();
    cy.createHero({ select: true }).then(({ name }) => {
      cy.visitSignedIn("/players/play");
      cy.contains("h2", name).should("be.visible");
    });
    cy.get(".hero-detail__identity").then(($identity) => {
      const top = $identity[0]!.getBoundingClientRect().top;
      cy.get(".hero-detail__panels")
        .scrollTo("bottom")
        .should(($pane) => {
          expect($pane[0]!.scrollTop).to.be.greaterThan(0);
        });
      cy.get(".hero-detail__identity").should(($pane) => {
        expect($pane[0]!.getBoundingClientRect().top).to.equal(top);
      });
    });
    cy.window().should((win) => {
      expect(win.scrollY).to.equal(0);
      expect(win.document.documentElement.scrollHeight).to.equal(win.innerHeight);
    });
    cy.getByCy("enter-dungeon").should(($button) => {
      const bounds = $button[0]!.getBoundingClientRect();
      expect(bounds.bottom).to.be.at.most(568);
    });
  });

  it("NO-US / harness — boots and renders the shell landmarks for a signed-in player", () => {
    cy.login();
    cy.visitSignedIn("/");
    cy.location("pathname").should("eq", "/game/");
    cy.get("main#main").should("exist");
    cy.contains("a", "Skip to main content").should("exist");
  });

  it("NO-US / harness — serves the root route as the client-rendered app document", () => {
    // ADR-FE-003: `/` is declared `ssr: false`, so the server sends the SPA shell.
    cy.request("/")
      .its("body")
      .should("contain", 'lang="en"')
      .and("contain", '<div id="__nuxt"></div>');
  });

  it("NO-US / accessibility — has no detectable accessibility violation on the sign-in screen", () => {
    cy.visit("/auth");
    cy.contains("h1", "Sign in to access the game").should("be.visible");
    cy.injectAxe();
    cy.get("main#main").should("exist");
    cy.checkA11y();
  });
});

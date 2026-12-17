# Traçabilité : user stories, critères d'acceptation et tests

ADR-FE-020. Chaque test d'acceptation porte l'identifiant de la story et du critère qu'il prouve :
`US-PLAYER-07 / CA1 — …` pour Cypress, `describe("US-DUNGEON-13")` puis `describe("CA1 — …")`
pour Vitest. Un test sans story porte `NO-US / <sujet>`.

**À lire avant de s'y fier.** Les numéros `CA` des stories Player sont **déduits de
`docs/player-us-implementation-plan.md`** (les exports Azure DevOps ne sont pas dans le dépôt).
Ils doivent être alignés sur la numérotation du backlog par la squad Player. Seule la story
`US-DUNGEON-13` porte ses CA dans le code, sous leur numérotation d'origine.

Statuts : **couvert** (un test prouve le critère), **partiel** (une partie seulement),
**non couvert** (aucun test trouvé), **non vérifié** (je n'ai pas cherché assez pour conclure).

## Stories Player

| Story                                 | CA        | Critère                                                                            | Niveau  | Test                                                                                                        | Statut                                                 |
| ------------------------------------- | --------- | ---------------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| US-PLAYER-07 Créer un héros           | CA1       | Un nom trop court est refusé, Confirmer reste inactif tant que le nom est invalide | Cypress | `heroes.cy.ts` : « rejects a hero name that is too short », « keeps Confirm disabled… »                     | couvert                                                |
|                                       | CA2       | On choisit une classe parmi celles du backend                                      | Cypress | `heroes.cy.ts` : « switches the chosen class »                                                              | couvert                                                |
|                                       | CA3       | L'aperçu suit le nom, la création ajoute le héros au roster                        | Cypress | `heroes.cy.ts` : « previews the name… », « creates a hero from the form »                                   | couvert                                                |
|                                       | CA4       | Création rejouable (clé d'idempotence), refus 400 et 409 (limite de dix héros)     | Vitest  | `playerApi.spec.ts` (clé et marquage `idempotent`)                                                          | partiel : le refus 409 n'est pas testé de bout en bout |
| US-PLAYER-08 Lister et sélectionner   | CA1       | Un nouveau joueur voit un roster vide et le compteur `0/10`                        | Cypress | `heroes.cy.ts` : « shows an empty roster… »                                                                 | couvert                                                |
|                                       | CA2       | Le héros apparaît dans la liste, compteur `1/10`                                   | Cypress | `heroes.cy.ts` : « lists a hero in the roster »                                                             | couvert                                                |
|                                       | CA3       | On sélectionne un héros (fiche ou sélecteur du lobby)                              | Cypress | `heroes.cy.ts` : « selects a hero from its sheet », `lobby.cy.ts` : « selects a hero from the hero picker » | couvert                                                |
|                                       | CA4       | Un héros déjà en session ne se sélectionne pas                                     | Vitest  | `selectedHero.spec.ts`, `sessionState.spec.ts`                                                              | non vérifié                                            |
| US-PLAYER-09 Fiche d'un héros         | CA1 à CA4 | Identité, attributs, PV, compétences, dégradation si Rewards indisponible          | —       | La fiche sert de point de départ à d'autres tests, aucun ne vérifie son contenu                             | **non couvert en E2E**                                 |
| US-PLAYER-10 Supprimer un héros       | CA1       | La suppression exige la saisie du nom                                              | Cypress | `heroes.cy.ts` : « deletes a hero once its name is typed »                                                  | couvert                                                |
|                                       | CA2       | Un héros dans une partie en cours ne peut pas être supprimé (409)                  | Vitest  | `useHeroDeletion.spec.ts`, `HeroDeletionModal.spec.ts`                                                      | couvert en unitaire, pas en E2E                        |
|                                       | CA3       | Une suppression rejouée est un succès                                              | Vitest  | `useHeroDeletion.spec.ts` : « treats a replayed deletion as a success »                                     | couvert en unitaire                                    |
|                                       | CA4       | Un lobby est fermé pour tous ses membres, avec avertissement                       | Vitest  | `HeroDeletionModal.spec.ts`, `lobbyClosure.spec.ts`                                                         | couvert en unitaire                                    |
| US-PLAYER-11 Démarrer une partie solo | CA1       | Sans héros sélectionné, le lobby ne se crée pas                                    | Cypress | `lobby.cy.ts` : « asks for a hero before creating a lobby »                                                 | couvert                                                |
|                                       | CA2       | Un lobby solo s'ouvre avec le héros sélectionné                                    | Cypress | `lobby.cy.ts` : « opens a solo lobby… », « goes back to Join a game… »                                      | couvert                                                |
|                                       | CA3       | Démarrer mène au donjon                                                            | Cypress | `play-solo-run.cy.ts`                                                                                       | couvert                                                |
|                                       | CA4       | Héros déjà engagé (COMMAND_CONFLICT), Dungeon indisponible, raison d'échec         | Vitest  | `useActiveSessionResume.spec.ts`, `useQuickRun.spec.ts`, `LobbyPage.spec.ts`                                | partiel : pas de parcours E2E                          |

## Autres stories

| Story                                | CA        | Critère                                                                        | Niveau | Test                                                | Statut                                                   |
| ------------------------------------ | --------- | ------------------------------------------------------------------------------ | ------ | --------------------------------------------------- | -------------------------------------------------------- |
| US-DUNGEON-13 Apparence du héros     | CA1 à CA4 | Look choisi, aucun look, look absent ou invalide, erreur ou délai sans blocage | Vitest | `HeroAppearanceAcceptanceTest.spec.ts`              | couvert                                                  |
| US-INV-01, 05 à 09 Inventaire        | —         | Voir, équiper, retirer, consommer, supprimer                                   | Vitest | `HeroInventoryView.spec.ts`, `inventoryApi.spec.ts` | non vérifié : les CA ne sont pas numérotés dans le dépôt |
| US 611 Récapitulatif des récompenses | —         | Résumé de distribution de groupe                                               | Vitest | `useRunRewards`                                     | non vérifié                                              |

## Tests sans story (`NO-US`)

Ils ne protègent aucun critère connu du dépôt. À rattacher à leur story dans le backlog ou à
assumer comme transverses.

| Test                                               | Sujet                                                          | Remarque                                        |
| -------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------- |
| `auth.cy.ts` (3 tests)                             | Protection des routes                                          | Transverse (ADR-FE-022)                         |
| `shell.cy.ts` (3 tests)                            | Banc de test, rendu CSR, accessibilité de l'écran de connexion | Transverse (ADR-FE-003, ADR-FE-012, ADR-FE-015) |
| `dungeon.cy.ts` (4 tests), `lobby.cy.ts` (2 tests) | Rejeu d'une graine de donjon                                   | Story à retrouver dans le backlog               |
| `marketplace.cy.ts` (1 test)                       | Consultation du marché depuis le donjon                        | Story à retrouver dans le backlog               |

## Ce que ces tests prouvent, et ce qu'ils ne prouvent pas

- Les tests Cypress prouvent qu'un parcours fonctionne contre les vrais services (Keycloak, Player,
  Dungeon, Reward) derrière le gateway. Ils ne prouvent pas toutes les règles de validation ni les
  cas d'erreur du backend, qui sont couverts en Vitest quand ils le sont.
- Un critère « couvert en unitaire » prouve la logique du composable, pas l'intégration avec le
  service réel.
- Aucun test ne prouve la résilience réseau de bout en bout : elle est prouvée par les tests
  du client Gateway (`gateway.spec.ts`, ADR-FE-017).
- Le nombre de tests ou un taux de couverture ne prouve pas qu'un critère est tenu : ce tableau
  est la preuve.

## Tenir le tableau à jour

Une pull request qui ajoute, renomme ou supprime un test d'acceptation met ce tableau à jour.
Pour chercher un critère : `grep -rn "US-PLAYER-07 / CA1" cypress app`.

[← README](README.md)

# Écrire un test E2E

Un test E2E rejoue ce que fait un joueur, dans un vrai navigateur et contre les vrais services.
On couvre les **parcours critiques**, pas chaque variante d'écran : pour une règle de calcul ou
un composant, un test unitaire suffit.

## 1. Décrire le scénario

Avant de coder, en trois lignes :

- **Départ** : ce qu'il faut avoir (un compte, un héros sélectionné…).
- **Étapes** : ce que le joueur fait.
- **Résultat** : ce qu'il **voit** à la fin.

## 2. Créer la spec

Un fichier par écran ou par parcours : `cypress/e2e/<nom>.cy.ts`. Il est pris en compte tout
seul, en local comme en CI.

```ts
describe("lobby", () => {
  beforeEach(() => cy.login());

  it("opens a solo lobby led by the selected hero", () => {
    // Départ : un héros créé par l'API, sans passer par l'écran de création.
    cy.createHero({ select: true }).then(({ name }) => {
      // Étapes : ce que fait le joueur.
      cy.visitSignedIn("/players/play");
      cy.getByCy("create-lobby").should("be.enabled").click();
      // Résultat : ce qu'il voit.
      cy.contains("h1", `${name}’s game`).should("be.visible");
    });
  });
});
```

## 3. Commandes disponibles

| Commande                            | Rôle                                                              |
| ----------------------------------- | ----------------------------------------------------------------- |
| `cy.login()`                        | Crée un compte neuf et le connecte. À appeler en premier.         |
| `cy.visitSignedIn("/players/play")` | Ouvre une page en étant connecté. Le chemin s'écrit sans `/game`. |
| `cy.createHero({ select: true })`   | Crée un Warrior par l'API. `select` le sélectionne.               |
| `cy.api("GET", "/api/…")`           | Appelle le gateway avec le compte du test, pour préparer un état. |
| `cy.getByCy("start-game")`          | Trouve l'élément `data-cy="start-game"`.                          |
| `cy.injectAxe()` `cy.checkA11y()`   | Vérifie l'accessibilité de la page affichée, une fois chargée.    |

Elles sont définies dans `cypress/support/e2e.ts`. Une préparation utile à plusieurs specs
(donner un objet à un héros, par exemple) s'ajoute là, et son type dans `index.d.ts`.

## 4. Règles

- **Un test ne dépend d'aucun autre.** Chacun crée son compte et ses données : il doit passer
  seul et dans n'importe quel ordre.
- **Préparer par l'API, tester par l'écran.** Seul le parcours visé passe par l'interface.
- **Jamais de `cy.wait(2000)`.** `should(...)` réessaie pendant 10 secondes.
- **Chercher comme un joueur** : un texte, un label, un rôle. Si rien n'est stable, ajouter un
  `data-cy` au composant. Jamais une classe CSS.
- **Pas de faux service** : on ne simule pas les réponses avec `cy.intercept`.
- **Attention au hasard** : pour un donjon, fixer la graine (voir `dungeon.cy.ts`).

## 5. Lancer sa spec

Il faut Docker, Node 24 et Python 3.12, avec les repos des backends clonés à côté de
`frontend-game`. Le port 3000 doit être libre.

Depuis `frontend-game`, installer les dépendances, puis construire les images et le front.
Le build est à refaire quand le code change :

```sh
npm ci
docker compose -f compose.backend.dev.yaml build player combat dungeon reward
npm run build
```

Puis démarrer la stack et ouvrir l'application Cypress : on y choisit sa spec et on suit chaque
étape à l'écran. Seule la commande Python change selon le système.

**Windows**

```powershell
py scripts/e2e/e2e_parallel.py backends
py scripts/e2e/e2e_parallel.py open
```

**Linux**

```sh
python3 scripts/e2e/e2e_parallel.py backends
python3 scripts/e2e/e2e_parallel.py open
```

`open` fait une pause d'une seconde après chaque action. Ajouter `--slow-mo 0` pour la retirer.

Pour lancer une spec sans fenêtre, comme en CI, remplacer `open` par
`tests --spec cypress/e2e/lobby.cy.ts`. Sous Linux, `tests` a besoin de `xvfb-run` (paquet
`xvfb` sous Debian et Ubuntu).

Détails et options : [local-stack.md](../local-stack.md#tests-end-to-end).

## 6. Si le test échoue en CI

En bas de la page du run GitHub Actions, télécharger l'artefact `cypress-results-runner-N` :

- `screenshots/` : l'écran au moment de l'échec. À regarder en premier.
- `workers/worker-0/backend.log` : les logs des services.
- `workers/worker-0/cypress.log` : la sortie de Cypress.

La CI teste avec la branche `dev` de chaque backend : un changement côté backend doit y être
mergé avant que la spec puisse passer.
